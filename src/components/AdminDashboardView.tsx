import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { ScholarshipItem } from '../types/scholarship';

interface AdminOverviewData {
  stats: {
    totalScholarships: number;
    verifiedScholarships: number;
    totalUsers: number;
    totalApplications: number;
    openFeedback: number;
  };
  providers: Array<{
    id: number;
    name: string;
    providerType: string;
    websiteUrl: string;
    verified: boolean;
  }>;
  feedbackList: Array<{
    id: number;
    issueType: string;
    subject: string;
    message: string;
    contactEmail: string;
    status: string;
    adminNotes: string;
    createdAt: string;
  }>;
}

interface AdminUserRow {
  id: number;
  email: string;
  fullName: string;
  role: string;
  emailVerified: boolean;
  createdAt: string;
}

interface AdminDashboardViewProps {
  scholarships: ScholarshipItem[];
  onRefreshScholarships: () => Promise<void>;
}

export function AdminDashboardView({
  scholarships,
  onRefreshScholarships,
}: AdminDashboardViewProps) {
  const [tab, setTab] = useState<'scholarships' | 'feedback' | 'users' | 'broadcast'>('scholarships');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [usersList, setUsersList] = useState<AdminUserRow[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Create Scholarship Form
  const [title, setTitle] = useState('');
  const [providerName, setProviderName] = useState('');
  const [providerType, setProviderType] = useState('Government');
  const [category, setCategory] = useState('Merit-Based');
  const [description, setDescription] = useState('');
  const [financialBenefit, setFinancialBenefit] = useState('');
  const [benefitAmountInr, setBenefitAmountInr] = useState('');
  const [applicationDeadline, setApplicationDeadline] = useState('');
  const [officialSourceUrl, setOfficialSourceUrl] = useState('');
  const [applicationUrl, setApplicationUrl] = useState('');
  const [applicationMethod, setApplicationMethod] = useState<'external_portal' | 'internal_form'>('external_portal');
  const [minPercentage, setMinPercentage] = useState('');
  const [maxFamilyIncome, setMaxFamilyIncome] = useState('');
  const [eligibleStatesStr, setEligibleStatesStr] = useState('All India');
  const [eligibleCoursesStr, setEligibleCoursesStr] = useState('All Courses');

  // Broadcast Form
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  const loadAdminData = async () => {
    try {
      const [ov, us] = await Promise.all([
        apiFetch<AdminOverviewData>('/api/admin/overview'),
        apiFetch<{ users: AdminUserRow[] }>('/api/admin/users'),
      ]);
      setOverview(ov);
      setUsersList(us.users);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to load admin console.');
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleCreateScholarship = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await apiFetch('/api/admin/scholarships', {
        method: 'POST',
        body: JSON.stringify({
          title,
          providerName,
          providerType,
          category,
          description,
          financialBenefit,
          benefitAmountInr: Number(benefitAmountInr) || 0,
          applicationDeadline,
          officialSourceUrl,
          applicationUrl: applicationUrl || officialSourceUrl,
          applicationMethod,
          eligibleStates: eligibleStatesStr.split(',').map((s) => s.trim()).filter(Boolean),
          eligibleCourses: eligibleCoursesStr.split(',').map((s) => s.trim()).filter(Boolean),
          eligibility: {
            minPercentage: minPercentage ? Number(minPercentage) : null,
            maxFamilyIncome: maxFamilyIncome ? Number(maxFamilyIncome) : null,
          },
          isDemoRecord: false,
        }),
      });
      setShowCreate(false);
      setTitle('');
      setProviderName('');
      setDescription('');
      setFinancialBenefit('');
      setOfficialSourceUrl('');
      setApplicationUrl('');
      setMsg('Scholarship created and verified in PostgreSQL.');
      await Promise.all([onRefreshScholarships(), loadAdminData()]);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to add scholarship.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (id: number) => {
    setBusy(true);
    try {
      await apiFetch(`/api/admin/scholarships/${id}/verify`, {
        method: 'POST',
        body: JSON.stringify({ verificationStatus: 'Officially Verified' }),
      });
      setMsg('Verification timestamp updated.');
      await Promise.all([onRefreshScholarships(), loadAdminData()]);
    } finally {
      setBusy(false);
    }
  };

  const handleArchiveOrDelete = async (id: number, archiveOnly: boolean) => {
    setBusy(true);
    try {
      await apiFetch(`/api/admin/scholarships/${id}?archive=${archiveOnly}`, {
        method: 'DELETE',
      });
      setMsg(archiveOnly ? 'Scholarship archived (Closed).' : 'Scholarship deleted.');
      await Promise.all([onRefreshScholarships(), loadAdminData()]);
    } finally {
      setBusy(false);
    }
  };

  const handleResolveFeedback = async (id: number, sendReplyEmail = false) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const note = (replyDrafts[id] || '').trim() || 'Reviewed and resolved.';
      const res = await apiFetch<{ replyEmailDelivered?: boolean }>(`/api/admin/feedback/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'resolved',
          adminNotes: note,
          sendReplyEmail,
        }),
      });
      if (sendReplyEmail) {
        setMsg(
          res.replyEmailDelivered
            ? 'Inquiry resolved and reply email sent to the sender.'
            : 'Inquiry resolved in desk. Direct SMTP/Resend email is not configured yet.'
        );
      } else {
        setMsg('Inquiry marked as resolved.');
      }
      await loadAdminData();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to update inquiry.');
    } finally {
      setBusy(false);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ sentCount: number }>('/api/admin/notifications/broadcast', {
        method: 'POST',
        body: JSON.stringify({ title: broadcastTitle, message: broadcastMessage }),
      });
      setMsg(`Notification broadcast delivered to ${res.sentCount} user(s).`);
      setBroadcastTitle('');
      setBroadcastMessage('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Broadcast failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
            Administrator Console
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Manage verified scholarships, review reported data corrections, inspect users, and send deadline broadcasts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((s) => !s)}
          className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Scholarship</span>
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {err}
        </div>
      )}

      {/* Analytics KPIs */}
      {overview && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          <Stat label="Total Scholarships" value={overview.stats.totalScholarships} />
          <Stat label="Officially Verified" value={overview.stats.verifiedScholarships} />
          <Stat label="Registered Users" value={overview.stats.totalUsers} />
          <Stat label="Tracked Applications" value={overview.stats.totalApplications} />
          <Stat label="Open Issue Reports" value={overview.stats.openFeedback} />
        </div>
      )}

      {/* Create Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateScholarship}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 grid sm:grid-cols-2 gap-4 text-xs"
        >
          <h2 className="sm:col-span-2 text-base font-bold text-slate-900 dark:text-white">
            Publish New Verified Scholarship
          </h2>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Scholarship Title"
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            required
            value={providerName}
            onChange={(e) => setProviderName(e.target.value)}
            placeholder="Provider / Organization Name"
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <select
            value={providerType}
            onChange={(e) => setProviderType(e.target.value)}
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="Government">Government</option>
            <option value="State Government">State Government</option>
            <option value="University">University</option>
            <option value="NGO">NGO</option>
            <option value="Corporate">Corporate</option>
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="Merit-Based">Merit-Based</option>
            <option value="Need-Based">Need-Based</option>
            <option value="Government">Government</option>
            <option value="Private">Private</option>
            <option value="Course-Specific">Course-Specific</option>
            <option value="Institution-Specific">Institution-Specific</option>
          </select>
          <input
            required
            value={financialBenefit}
            onChange={(e) => setFinancialBenefit(e.target.value)}
            placeholder="Financial Benefit (e.g. ₹50,000/year)"
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            type="number"
            value={benefitAmountInr}
            onChange={(e) => setBenefitAmountInr(e.target.value)}
            placeholder="Numeric Amount INR (e.g. 50000)"
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            type="date"
            required
            value={applicationDeadline}
            onChange={(e) => setApplicationDeadline(e.target.value)}
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <select
            value={applicationMethod}
            onChange={(e) => setApplicationMethod(e.target.value as 'external_portal' | 'internal_form')}
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="external_portal">External Official Portal</option>
            <option value="internal_form">Direct Internal Form</option>
          </select>
          <input
            required
            type="url"
            value={officialSourceUrl}
            onChange={(e) => setOfficialSourceUrl(e.target.value)}
            placeholder="Official Source URL (https://...)"
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            type="url"
            value={applicationUrl}
            onChange={(e) => setApplicationUrl(e.target.value)}
            placeholder="Application Portal URL (optional if same)"
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            type="number"
            value={minPercentage}
            onChange={(e) => setMinPercentage(e.target.value)}
            placeholder="Min Percentage (e.g. 75)"
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            type="number"
            value={maxFamilyIncome}
            onChange={(e) => setMaxFamilyIncome(e.target.value)}
            placeholder="Max Family Income INR (e.g. 600000)"
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            value={eligibleStatesStr}
            onChange={(e) => setEligibleStatesStr(e.target.value)}
            placeholder="Eligible States (comma-separated)"
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            value={eligibleCoursesStr}
            onChange={(e) => setEligibleCoursesStr(e.target.value)}
            placeholder="Eligible Courses (comma-separated)"
            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Official scholarship summary & eligibility overview..."
            className="sm:col-span-2 px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-lg bg-blue-600 text-white font-semibold"
            >
              Publish Verified Scholarship
            </button>
          </div>
        </form>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-fit overflow-x-auto">
        {(['scholarships', 'feedback', 'users', 'broadcast'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold capitalize whitespace-nowrap ${
              tab === t
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t === 'feedback' ? 'Reported Issues & Inquiries' : t}
          </button>
        ))}
      </div>

      {/* Tab 1: Scholarships Table */}
      {tab === 'scholarships' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500">
                <th className="p-4">Scholarship</th>
                <th className="p-4">Deadline</th>
                <th className="p-4">Status</th>
                <th className="p-4">Verification</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scholarships.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="p-4">
                    <p className="font-bold text-slate-900 dark:text-white">{s.title}</p>
                    <p className="text-slate-500">
                      {s.providerName} · {s.category}
                    </p>
                  </td>
                  <td className="p-4 tabular-nums">{s.applicationDeadline}</td>
                  <td className="p-4 font-semibold">{s.status}</td>
                  <td className="p-4">
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold block">
                      {s.verificationStatus}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      Verified {s.lastVerifiedDate}
                    </span>
                  </td>
                  <td className="p-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleVerify(s.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 font-semibold inline-flex items-center gap-1"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Re-Verify</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchiveOrDelete(s.id, true)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold"
                    >
                      Archive
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchiveOrDelete(s.id, false)}
                      className="p-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600"
                      aria-label="Delete scholarship"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 2: Feedback */}
      {tab === 'feedback' && overview && (
        <div className="space-y-3">
          {overview.feedbackList.length === 0 ? (
            <p className="text-sm text-slate-500 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              No issue reports or contact inquiries logged yet.
            </p>
          ) : (
            overview.feedbackList.map((f) => (
              <div
                key={f.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-slate-500">
                      {f.issueType} · {f.contactEmail || 'Anonymous'} · Status: <strong>{f.status}</strong>
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{f.subject}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{f.message}</p>
                    {f.adminNotes && (
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 pt-1">
                        Admin Note: {f.adminNotes}
                      </p>
                    )}
                  </div>
                  {f.contactEmail && (
                    <a
                      href={`mailto:${encodeURIComponent(f.contactEmail)}?subject=${encodeURIComponent(`Re: ${f.subject}`)}`}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0"
                    >
                      Reply in Mail App
                    </a>
                  )}
                </div>

                {f.status !== 'resolved' && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={replyDrafts[f.id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [f.id]: e.target.value }))
                      }
                      placeholder="Write a verification reply or resolution note..."
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                    <div className="flex gap-2 shrink-0">
                      {f.contactEmail && (
                        <button
                          type="button"
                          disabled={busy || !(replyDrafts[f.id] || '').trim()}
                          onClick={() => handleResolveFeedback(f.id, true)}
                          className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>Send Reply &amp; Resolve</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleResolveFeedback(f.id, false)}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Mark Resolved</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Users */}
      {tab === 'users' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500">
                <th className="p-4">Name</th>
                <th className="p-4">Email</th>
                <th className="p-4">Role</th>
                <th className="p-4">Verified</th>
                <th className="p-4">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {usersList.map((u) => (
                <tr key={u.id}>
                  <td className="p-4 font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
                    <Users className="h-3.5 w-3.5 text-slate-400" />
                    {u.fullName}
                  </td>
                  <td className="p-4">{u.email}</td>
                  <td className="p-4 capitalize font-semibold">{u.role}</td>
                  <td className="p-4">{u.emailVerified ? 'Verified' : 'Pending'}</td>
                  <td className="p-4 tabular-nums">{u.createdAt.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 4: Broadcast */}
      {tab === 'broadcast' && (
        <form
          onSubmit={handleBroadcast}
          className="max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 text-xs"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Broadcast Platform Alert to Students
          </h2>
          <input
            required
            value={broadcastTitle}
            onChange={(e) => setBroadcastTitle(e.target.value)}
            placeholder="Alert title (e.g. NSP Scholarship Window Closing in 7 Days)"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <textarea
            required
            rows={3}
            value={broadcastMessage}
            onChange={(e) => setBroadcastMessage(e.target.value)}
            placeholder="Alert details and next steps..."
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Send Broadcast</span>
          </button>
        </form>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
      <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{value}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{label}</p>
    </div>
  );
}

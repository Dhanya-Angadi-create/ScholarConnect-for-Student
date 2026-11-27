import React from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  Clock,
  FileWarning,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import type {
  AppView,
  ScholarshipApplication,
  ScholarshipItem,
  StudentDocument,
} from '../types/scholarship';

interface DashboardViewProps {
  scholarships: ScholarshipItem[];
  applications: ScholarshipApplication[];
  documents: StudentDocument[];
  onNavigate: (view: AppView) => void;
  onViewScholarship: (scholarship: ScholarshipItem) => void;
}

const CHART_COLORS = ['#2563EB', '#059669', '#6366F1', '#D97706', '#64748B'];

export function DashboardView({
  scholarships,
  applications,
  documents,
  onNavigate,
  onViewScholarship,
}: DashboardViewProps) {
  const { user, profile } = useAuth();

  const matched = scholarships.filter((s) => s.evaluation.matchGroup === 'matched');
  const saved = scholarships.filter((s) => s.isSaved);
  const submitted = applications.filter((a) =>
    ['Submitted', 'Under Review', 'Shortlisted', 'Approved', 'Award Received'].includes(a.status)
  );
  const closingSoon = scholarships
    .filter(
      (s) =>
        s.status === 'Open' &&
        s.evaluation.daysRemaining !== null &&
        s.evaluation.daysRemaining >= 0 &&
        s.evaluation.daysRemaining <= 14
    )
    .slice(0, 4);

  const recentlyAdded = [...scholarships]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 3);

  const inProgressApps = applications.filter((a) =>
    ['Saved', 'Interested', 'Preparing', 'Application Started', 'Documents Pending'].includes(
      a.status
    )
  );

  // Missing docs across matched/saved scholarships
  const requiredCategoriesForActive = new Set<string>();
  for (const s of [...matched, ...saved]) {
    for (const d of s.requiredDocuments) {
      if (d.isRequired) requiredCategoriesForActive.add(d.documentCategory);
    }
  }
  const uploadedCategories = new Set(documents.map((d) => d.documentCategory));
  let missingDocsCount = 0;
  requiredCategoriesForActive.forEach((cat) => {
    if (!uploadedCategories.has(cat)) missingDocsCount++;
  });

  // Chart 1: Category breakdown of scholarships
  const categoryMap = new Map<string, number>();
  for (const s of scholarships) {
    categoryMap.set(s.category, (categoryMap.get(s.category) || 0) + 1);
  }
  const categoryChartData = Array.from(categoryMap.entries()).map(([name, count]) => ({
    name,
    count,
  }));

  // Chart 2: Application pipeline status counts
  const statusBuckets = [
    { stage: 'Saved / Prep', count: applications.filter((a) => ['Saved', 'Interested', 'Preparing', 'Documents Pending'].includes(a.status)).length },
    { stage: 'Started', count: applications.filter((a) => a.status === 'Application Started').length },
    { stage: 'Submitted', count: applications.filter((a) => ['Submitted', 'Under Review'].includes(a.status)).length },
    { stage: 'Awarded', count: applications.filter((a) => ['Shortlisted', 'Approved', 'Award Received'].includes(a.status)).length },
  ];

  const completion = profile?.completionPercentage ?? 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Welcome & Profile Completion */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
            Welcome back, {profile?.fullName || user?.fullName || 'Student'}!
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Your scholarship profile is <strong className="text-slate-900 dark:text-white tabular-nums">{completion}% complete</strong>.{' '}
            {completion < 100
              ? 'Add remaining details to unlock stricter state and academic matches.'
              : 'Your eligibility profile is ready for matching.'}
          </p>
          <div className="w-full max-w-md h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden pt-0 mt-2">
            <div className="h-full bg-blue-600" style={{ width: `${completion}%` }} />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-white inline-flex items-center gap-1.5"
          >
            <UserCheck className="h-4 w-4" />
            <span>Update Profile</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('match')}
            className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Sparkles className="h-4 w-4" />
            <span>Find Scholarships for Me</span>
          </button>
        </div>
      </div>

      {/* 5 Key Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <MetricCard
          label="Matching Your Profile"
          value={matched.length}
          accent="text-emerald-600 dark:text-emerald-400"
          onClick={() => onNavigate('match')}
        />
        <MetricCard
          label="Scholarships Saved"
          value={saved.length}
          accent="text-blue-600 dark:text-blue-400"
          onClick={() => onNavigate('discover')}
        />
        <MetricCard
          label="Applications Submitted"
          value={submitted.length}
          accent="text-indigo-600 dark:text-indigo-400"
          onClick={() => onNavigate('applications')}
        />
        <MetricCard
          label="Upcoming Deadlines"
          value={closingSoon.length}
          accent="text-amber-600 dark:text-amber-400"
          onClick={() => onNavigate('discover')}
        />
        <MetricCard
          label="Missing Documents"
          value={missingDocsCount}
          accent="text-slate-900 dark:text-white"
          onClick={() => onNavigate('documents')}
        />
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Application Progress Pipeline
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Current stage distribution across your tracked scholarships
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusBuckets}>
                <XAxis dataKey="stage" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Scholarship Catalog by Category
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distribution of available verified schemes across categories
            </p>
          </div>
          <div className="h-56 w-full flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryChartData}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {categoryChartData.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-1.5 text-xs shrink-0 pr-2">
              {categoryChartData.map((entry, idx) => (
                <div key={entry.name} className="flex items-center gap-2 tabular-nums">
                  <span
                    className="h-2.5 w-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                  />
                  <span className="text-slate-700 dark:text-slate-300">{entry.name}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">({entry.count})</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Personalized Sections */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Best Matches */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Best Matches for You
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('match')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              <span>See all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {matched.length === 0 ? (
            <div className="text-sm text-slate-500 dark:text-slate-400 space-y-2 py-4">
              <p>Complete your profile to see confirmed 100% matched scholarships.</p>
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Update Profile Now
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {matched.slice(0, 4).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onViewScholarship(s)}
                  className="w-full py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {s.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {s.financialBenefit} · Due {s.applicationDeadline}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                    Strong Match
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Closing Soon */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600" />
              <span>Scholarships Closing Soon</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              View calendar
            </button>
          </div>
          {closingSoon.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No open scholarships closing within the next 14 days.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {closingSoon.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onViewScholarship(s)}
                  className="w-full py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {s.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {s.providerName}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 tabular-nums shrink-0">
                    {s.evaluation.daysRemaining}d left
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Continue Applications */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookmarkCheck className="h-4 w-4 text-blue-600" />
              <span>Continue Your Applications</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('applications')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Open Tracker
            </button>
          </div>
          {inProgressApps.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No in-progress applications yet. Open any scholarship and click &ldquo;Apply Now&rdquo; to start tracking.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {inProgressApps.slice(0, 4).map((app) => (
                <div key={app.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {app.scholarship?.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      Next: {app.nextAction}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                    {app.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recommended Next Steps + Recently Added */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Recommended Next Steps
          </h2>
          <div className="space-y-2.5 text-xs">
            {completion < 100 && (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left flex items-center justify-between"
              >
                <span>Complete remaining student profile fields ({completion}% done)</span>
                <ArrowRight className="h-4 w-4 text-blue-600 shrink-0" />
              </button>
            )}
            {missingDocsCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('documents')}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-1.5">
                  <FileWarning className="h-4 w-4 text-amber-600" />
                  Upload {missingDocsCount} missing document category(ies) to your private vault
                </span>
                <ArrowRight className="h-4 w-4 text-blue-600 shrink-0" />
              </button>
            )}
            {recentlyAdded.slice(0, 2).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onViewScholarship(s)}
                className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left flex items-center justify-between gap-2"
              >
                <span className="truncate">Recently verified: {s.title}</span>
                <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  accent,
  onClick,
}: {
  label: string;
  value: number;
  accent: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-blue-500 transition-colors"
    >
      <p className={`text-2xl sm:text-3xl font-bold tabular-nums ${accent}`}>{value}</p>
      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{label}</p>
    </button>
  );
}

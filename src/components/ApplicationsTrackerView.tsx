import React, { useState } from 'react';
import { Clock, ExternalLink, History, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { ScholarshipApplication, ScholarshipItem } from '../types/scholarship';

const APPLICATION_STATUSES = [
  'Saved',
  'Interested',
  'Preparing',
  'Application Started',
  'Documents Pending',
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Approved',
  'Rejected',
  'Award Received',
];

interface ApplicationsTrackerViewProps {
  applications: ScholarshipApplication[];
  onRefresh: () => Promise<void>;
  onViewScholarshipById: (id: number) => void;
  onExplore: () => void;
  scholarships: ScholarshipItem[];
}

export function ApplicationsTrackerView({
  applications,
  onRefresh,
  onViewScholarshipById,
  onExplore,
}: ApplicationsTrackerViewProps) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editStatus, setEditStatus] = useState('');
  const [editRef, setEditRef] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editNextAction, setEditNextAction] = useState('');
  const [historyOpenId, setHistoryOpenId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const startEdit = (app: ScholarshipApplication) => {
    setEditingId(app.id);
    setEditStatus(app.status);
    setEditRef(app.referenceNumber);
    setEditNotes(app.notes);
    setEditNextAction(app.nextAction);
  };

  const handleSaveUpdate = async (id: number) => {
    setSaving(true);
    try {
      await apiFetch(`/api/applications/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: editStatus,
          referenceNumber: editRef,
          notes: editNotes,
          nextAction: editNextAction,
        }),
      });
      setEditingId(null);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/applications/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  const visibleApps =
    statusFilter === 'All'
      ? applications
      : applications.filter((a) => a.status === statusFilter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
            Application Tracker
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Monitor deadlines, reference numbers, next actions, and status history across all applications.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
        >
          <option value="All">All Statuses ({applications.length})</option>
          {APPLICATION_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {visibleApps.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No tracked applications yet
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Explore scholarships and click &ldquo;Apply Now&rdquo; to track external portal submissions or submit partner applications.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="px-4 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
          >
            Explore Scholarships
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleApps.map((app) => (
            <div
              key={app.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {app.isStudentReported
                        ? 'External Portal · Student-Reported Status'
                        : 'ScholarConnect Verified Direct Submission'}
                    </span>
                    {app.referenceNumber && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          Ref: {app.referenceNumber}
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onViewScholarshipById(app.scholarshipId)}
                    className="text-lg font-bold text-slate-900 dark:text-white hover:text-blue-600 text-left block"
                  >
                    {app.scholarship?.title || `Scholarship #${app.scholarshipId}`}
                  </button>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      Deadline: {app.scholarship?.applicationDeadline || '—'}
                    </span>
                    {app.appliedAt && (
                      <span>
                        Applied: {new Date(app.appliedAt).toISOString().slice(0, 10)}
                      </span>
                    )}
                    <span>Next Action: {app.nextAction}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                      ['Approved', 'Award Received', 'Submitted', 'Shortlisted'].includes(app.status)
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900'
                        : app.status === 'Rejected'
                        ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900'
                        : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900'
                    }`}
                  >
                    {app.status}
                  </span>

                  {app.scholarship?.applicationUrl &&
                    app.scholarship.applicationMethod === 'external_portal' && (
                      <a
                        href={app.scholarship.applicationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <span>Official Portal</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}

                  <button
                    type="button"
                    onClick={() => startEdit(app)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Update Status
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setHistoryOpenId(historyOpenId === app.id ? null : app.id)
                    }
                    className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    aria-label="View status history"
                  >
                    <History className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(app.id)}
                    className="p-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                    aria-label="Remove application"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {app.notes && (
                <p className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 p-3 rounded-lg">
                  <strong>Notes:</strong> {app.notes}
                </p>
              )}

              {editingId === app.id && (
                <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 grid sm:grid-cols-2 gap-3 text-xs">
                  <label className="block space-y-1">
                    <span className="font-semibold">Status</span>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      {APPLICATION_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold">Reference Number</span>
                    <input
                      type="text"
                      value={editRef}
                      onChange={(e) => setEditRef(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold">Next Action</span>
                    <input
                      type="text"
                      value={editNextAction}
                      onChange={(e) => setEditNextAction(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold">Notes</span>
                    <input
                      type="text"
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </label>
                  <div className="sm:col-span-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSaveUpdate(app.id)}
                      className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                    >
                      {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </div>
              )}

              {historyOpenId === app.id && app.history && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                  <p className="font-bold text-slate-800 dark:text-slate-200">Status History</p>
                  {app.history.map((h) => (
                    <div key={h.id} className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                      <span>
                        {h.previousStatus ? `${h.previousStatus} → ` : ''}
                        <strong className="text-slate-900 dark:text-white">{h.newStatus}</strong>
                        {h.note ? ` · ${h.note}` : ''}
                      </span>
                      <span className="tabular-nums shrink-0">
                        {new Date(h.changedAt).toISOString().slice(0, 10)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

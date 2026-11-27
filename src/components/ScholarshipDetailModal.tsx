import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Flag,
  HelpCircle,
  Lock,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { ScholarshipItem } from '../types/scholarship';

interface ScholarshipDetailModalProps {
  scholarship: ScholarshipItem;
  initialApplyOpen?: boolean;
  onClose: () => void;
  onGoDocuments: () => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onRefreshData: () => Promise<void>;
  onAskScholarBot: (scholarship: ScholarshipItem) => void;
}

export function ScholarshipDetailModal({
  scholarship,
  initialApplyOpen = false,
  onClose,
  onGoDocuments,
  onOpenAuth,
  onRefreshData,
  onAskScholarBot,
}: ScholarshipDetailModalProps) {
  const { user, profile } = useAuth();
  const [applyPanelOpen, setApplyPanelOpen] = useState(initialApplyOpen);
  const [reportOpen, setReportOpen] = useState(false);

  // External Portal Tracking state
  const [extReference, setExtReference] = useState(scholarship.application?.referenceNumber || '');
  const [extNotes, setExtNotes] = useState(scholarship.application?.notes || '');
  const [portalOpened, setPortalOpened] = useState(false);

  // Internal Application Form state
  const [internalStep, setInternalStep] = useState<'edit' | 'preview' | 'submitted'>('edit');
  const [statementOfPurpose, setStatementOfPurpose] = useState('');
  const [bankAccountLast4, setBankAccountLast4] = useState('');
  const [acknowledgeDocs, setAcknowledgeDocs] = useState(false);
  const [submittedRef, setSubmittedRef] = useState(scholarship.application?.referenceNumber || '');

  // Report Incorrect Info state
  const [reportType, setReportType] = useState('incorrect_deadline');
  const [reportMessage, setReportMessage] = useState('');
  const [reportSent, setReportSent] = useState(false);

  const [busy, setBusy] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { evaluation } = scholarship;
  const isInternal = scholarship.applicationMethod === 'internal_form';

  const handleExternalAction = async (status: 'Application Started' | 'Submitted') => {
    if (!user) {
      onOpenAuth('login');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await apiFetch('/api/applications', {
        method: 'POST',
        body: JSON.stringify({
          scholarshipId: scholarship.id,
          status,
          referenceNumber: extReference,
          notes: extNotes,
          nextAction:
            status === 'Submitted'
              ? 'Monitor official portal for verification results'
              : 'Complete form on official portal and save reference number',
        }),
      });
      await onRefreshData();
      setFeedbackMsg(
        status === 'Submitted'
          ? 'Application recorded as Student-Reported Submitted in your Application Tracker.'
          : 'Application marked as Started. Complete your submission on the official portal and return to record your reference number.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update application.');
    } finally {
      setBusy(false);
    }
  };

  const handleInternalSubmit = async () => {
    if (!user) {
      onOpenAuth('login');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ application: { referenceNumber: string } }>('/api/applications', {
        method: 'POST',
        body: JSON.stringify({
          scholarshipId: scholarship.id,
          status: 'Submitted',
          acknowledgeMissingDocs: acknowledgeDocs,
          submittedData: {
            fullName: profile?.fullName || user.fullName,
            email: user.email,
            state: profile?.state,
            course: profile?.course,
            institution: profile?.institution,
            percentageOrCgpa: profile?.percentageOrCgpa,
            annualFamilyIncome: profile?.annualFamilyIncome,
            statementOfPurpose,
            bankAccountLast4,
          },
          notes: 'Submitted directly via ScholarConnect authorized partner form.',
        }),
      });
      setSubmittedRef(res.application.referenceNumber);
      setInternalStep('submitted');
      await onRefreshData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({
          scholarshipId: scholarship.id,
          issueType: reportType,
          subject: `Report on ${scholarship.title}`,
          message: reportMessage,
          contactEmail: user?.email || '',
        }),
      });
      setReportSent(true);
      setReportMessage('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send report.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm p-3 sm:p-6">
      <div className="max-w-4xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-4">
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50 dark:bg-slate-950">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Scholarships</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAskScholarBot(scholarship)}
              className="px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/60"
            >
              Ask ScholarBot
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-8">
          {/* Header Information */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {scholarship.providerName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{scholarship.providerType}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" />
                {scholarship.verificationStatus}
              </span>
              <span aria-hidden="true">·</span>
              <span>Last verified on {scholarship.lastVerifiedDate}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
              {scholarship.title}
            </h1>
            <p className="text-base font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
              {scholarship.financialBenefit}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {scholarship.description}
            </p>
          </div>

          {/* Key Metadata Grid */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 text-xs">
            <div>
              <p className="text-slate-500 dark:text-slate-400">Application Window</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
                {scholarship.applicationStartDate} → {scholarship.applicationDeadline}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Income Limit</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
                {scholarship.eligibility?.maxFamilyIncome
                  ? `≤ ₹${scholarship.eligibility.maxFamilyIncome.toLocaleString('en-IN')}/yr`
                  : 'No income ceiling specified'}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Academic Cutoff</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
                {scholarship.eligibility?.minPercentage
                  ? `Minimum ${scholarship.eligibility.minPercentage}%`
                  : 'Pass in qualifying exam'}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Application Channel</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-1">
                {isInternal ? 'Direct via ScholarConnect' : 'Official External Portal'}
              </p>
            </div>
          </div>

          {/* Interactive Eligibility Check */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Interactive Eligibility Check
              </h2>
              {user && (
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                  {evaluation.satisfiedCount} of {evaluation.totalCriteria} criteria satisfied
                </span>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {evaluation.criteriaChecklist.map((item) => (
                <div key={item.criterion} className="p-3.5 flex items-start gap-3 text-sm">
                  {item.status === 'satisfied' && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  )}
                  {item.status === 'missing' && (
                    <HelpCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  )}
                  {item.status === 'not_met' && (
                    <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white text-xs">
                      {item.criterion}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Document Readiness Checklist */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Required Documents Checklist
              </h2>
              {user && (
                <button
                  type="button"
                  onClick={onGoDocuments}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Open Document Organizer
                </button>
              )}
            </div>

            {user && evaluation.missingRequiredDocsCount > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Warning: {evaluation.missingRequiredDocsCount} required document(s) are missing or expired in your private organizer. Prepare them before submitting.
                </span>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {evaluation.documentChecklist.map((doc) => (
                <div key={doc.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {doc.documentLabel}
                      {doc.isRequired ? (
                        <span className="text-xs font-normal text-slate-500"> (Required)</span>
                      ) : (
                        <span className="text-xs font-normal text-slate-500"> (Optional)</span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{doc.reason}</p>
                  </div>
                  <div className="shrink-0 text-xs font-semibold">
                    {doc.status === 'verified' && (
                      <span className="text-emerald-700 dark:text-emerald-400">
                        ✓ Verified by student ({doc.fileName})
                      </span>
                    )}
                    {doc.status === 'uploaded' && (
                      <span className="text-blue-700 dark:text-blue-400">
                        ✓ Uploaded ({doc.fileName})
                      </span>
                    )}
                    {doc.status === 'missing' && (
                      <span className="text-slate-500 dark:text-slate-400">○ Missing</span>
                    )}
                    {doc.status === 'expired' && (
                      <span className="text-amber-700 dark:text-amber-400">○ Expired / Update needed</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Eligibility & Selection Details */}
          <div className="grid sm:grid-cols-2 gap-6 text-sm">
            <div className="space-y-2">
              <h3 className="font-bold text-slate-900 dark:text-white">Eligible Courses &amp; Institutions</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                <strong>Courses:</strong> {scholarship.eligibleCourses.join(', ')}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                <strong>States:</strong> {scholarship.eligibleStates.join(', ')}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                <strong>Institutions:</strong> {scholarship.eligibleInstitutions.join(', ')}
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-bold text-slate-900 dark:text-white">Selection &amp; Renewal Criteria</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                <strong>Selection:</strong> {scholarship.selectionProcedure}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                <strong>Renewal:</strong> {scholarship.renewalCriteria}
              </p>
            </div>
          </div>

          {/* Official Source Link */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                Official Source Information
              </p>
              <p className="text-slate-500 dark:text-slate-400 truncate max-w-md">
                {scholarship.officialSourceUrl}
              </p>
            </div>
            {!isInternal && (
              <a
                href={scholarship.officialSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                <span>Verify Official Portal</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {/* APPLY SECTION */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
            {!applyPanelOpen ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setReportOpen((r) => !r)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>Report Incorrect Information</span>
                </button>
                <button
                  type="button"
                  onClick={() => setApplyPanelOpen(true)}
                  className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <FileCheck2 className="h-4 w-4" />
                  <span>Apply for This Scholarship</span>
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {isInternal
                      ? 'Direct Application Form (Authorized Partner)'
                      : 'Guided External Portal Application'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setApplyPanelOpen(false)}
                    className="text-xs text-slate-500 hover:underline"
                  >
                    Collapse
                  </button>
                </div>

                {feedbackMsg && (
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">
                    {feedbackMsg}
                  </div>
                )}
                {errorMsg && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                    {errorMsg}
                  </div>
                )}

                {!user ? (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-700 dark:text-slate-300">
                      Sign in to save your application progress, verify document readiness, and record your reference number.
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                    >
                      Sign In to Apply
                    </button>
                  </div>
                ) : !isInternal ? (
                  /* METHOD A: EXTERNAL OFFICIAL PORTAL */
                  <div className="space-y-4">
                    <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                      <li>Confirm your required documents above are ready before leaving ScholarConnect.</li>
                      <li>Open the official provider portal and register / sign in using your official credentials.</li>
                      <li>Complete and submit the official form, then note down your portal application/reference number.</li>
                      <li>Return here to mark your application as Started or Student-Reported Submitted for deadline tracking.</li>
                    </ol>

                    <div className="flex flex-wrap gap-3">
                      <a
                        href={scholarship.applicationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setPortalOpened(true)}
                        className="px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <span>Open Official Application Portal</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleExternalAction('Application Started')}
                        className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-white"
                      >
                        Mark Application as Started
                      </button>
                    </div>

                    {portalOpened && (
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Opening the official link does not mark your application as submitted. Once you finish submitting on the official site, record it below.
                      </p>
                    )}

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={extReference}
                        onChange={(e) => setExtReference(e.target.value)}
                        placeholder="Optional portal reference / acknowledgment no."
                        className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      />
                      <input
                        type="text"
                        value={extNotes}
                        onChange={(e) => setExtNotes(e.target.value)}
                        placeholder="Optional personal note (e.g. Bonafide submitted)"
                        className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleExternalAction('Submitted')}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      {busy ? 'Saving...' : 'Mark as Submitted (Student-Reported)'}
                    </button>
                  </div>
                ) : internalStep === 'submitted' ? (
                  /* METHOD B: SUBMITTED CONFIRMATION */
                  <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-sm">
                      <CheckCircle2 className="h-5 w-5" />
                      <span>Application Submitted Successfully</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300">
                      Your direct partner application has been recorded. Your verifiable reference number is:
                    </p>
                    <p className="font-mono text-base font-bold text-slate-900 dark:text-white">
                      {submittedRef}
                    </p>
                  </div>
                ) : internalStep === 'preview' ? (
                  /* METHOD B: PREVIEW */
                  <div className="space-y-3 text-xs">
                    <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                      <p className="font-bold text-sm text-slate-900 dark:text-white">
                        Application Preview
                      </p>
                      <p><strong>Applicant:</strong> {profile?.fullName || user.fullName} ({user.email})</p>
                      <p><strong>State &amp; Course:</strong> {profile?.state || 'Not set'} · {profile?.course || 'Not set'}</p>
                      <p><strong>Institution:</strong> {profile?.institution || 'Not set'}</p>
                      <p><strong>Academic Score:</strong> {profile?.percentageOrCgpa ?? 'Not set'} ({profile?.scoreType})</p>
                      <p><strong>Family Income:</strong> {profile?.annualFamilyIncome ? `₹${profile.annualFamilyIncome.toLocaleString('en-IN')}` : 'Not set'}</p>
                      <p><strong>Statement of Purpose:</strong> {statementOfPurpose}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setInternalStep('edit')}
                        className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                      >
                        Edit Details
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleInternalSubmit}
                        className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>{busy ? 'Submitting...' : 'Confirm & Submit Application'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* METHOD B: FORM EDIT */
                  <div className="space-y-3 text-xs">
                    <div className="grid sm:grid-cols-2 gap-3 p-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div>
                        <span className="text-slate-500">Auto-populated Name:</span>
                        <p className="font-semibold text-slate-900 dark:text-white">{profile?.fullName || user.fullName}</p>
                      </div>
                      <div>
                        <span className="text-slate-500">Course &amp; Score:</span>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {profile?.course || 'Incomplete'} · {profile?.percentageOrCgpa ?? '—'}
                        </p>
                      </div>
                    </div>

                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Statement of Purpose / Financial Need Summary
                      </span>
                      <textarea
                        rows={3}
                        required
                        value={statementOfPurpose}
                        onChange={(e) => setStatementOfPurpose(e.target.value)}
                        placeholder="Briefly describe your academic goals and how this scholarship supports your education..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Bank Account Last 4 Digits (for DBT verification only — never share PINs)
                      </span>
                      <input
                        type="text"
                        maxLength={4}
                        value={bankAccountLast4}
                        onChange={(e) => setBankAccountLast4(e.target.value.replace(/\D/g, ''))}
                        placeholder="e.g., 4821"
                        className="w-40 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                      />
                    </label>

                    {evaluation.missingRequiredDocsCount > 0 && (
                      <label className="flex items-center gap-2 text-amber-800 dark:text-amber-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={acknowledgeDocs}
                          onChange={(e) => setAcknowledgeDocs(e.target.checked)}
                          className="h-4 w-4 rounded"
                        />
                        <span>
                          I acknowledge {evaluation.missingRequiredDocsCount} required document(s) are not yet in my organizer (upload them first for full verification).
                        </span>
                      </label>
                    )}

                    <div className="flex items-center justify-between pt-2">
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Lock className="h-3.5 w-3.5" />
                        Profile details auto-attached securely
                      </span>
                      <button
                        type="button"
                        disabled={!statementOfPurpose.trim()}
                        onClick={() => setInternalStep('preview')}
                        className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        Preview Application
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Report Incorrect Info Form */}
            {reportOpen && (
              <form
                onSubmit={handleReportSubmit}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3"
              >
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Report Incorrect Scholarship Information
                </p>
                {reportSent ? (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">
                    Thank you. Your correction report has been logged for administrator review.
                  </p>
                ) : (
                  <>
                    <select
                      value={reportType}
                      onChange={(e) => setReportType(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      <option value="incorrect_deadline">Incorrect Deadline</option>
                      <option value="broken_link">Broken Official Portal Link</option>
                      <option value="wrong_eligibility">Wrong Eligibility Criteria</option>
                    </select>
                    <textarea
                      rows={2}
                      required
                      value={reportMessage}
                      onChange={(e) => setReportMessage(e.target.value)}
                      placeholder="Describe what needs correction and share the official circular URL if available..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold"
                    >
                      Submit Report
                    </button>
                  </>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

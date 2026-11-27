import React, { useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  HelpCircle,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import type { ScholarshipItem } from '../types/scholarship';

interface ScholarshipCardProps {
  scholarship: ScholarshipItem;
  isAuthenticated: boolean;
  isCompared: boolean;
  onToggleCompare: (id: number) => void;
  onToggleSave: (id: number) => void;
  onViewDetails: (scholarship: ScholarshipItem) => void;
  onApply: (scholarship: ScholarshipItem) => void;
}

export function ScholarshipCard({
  scholarship,
  isAuthenticated,
  isCompared,
  onToggleCompare,
  onToggleSave,
  onViewDetails,
  onApply,
}: ScholarshipCardProps) {
  const [showReasons, setShowReasons] = useState(false);
  const { evaluation } = scholarship;
  const days = evaluation.daysRemaining;
  const isClosingSoon = days !== null && days >= 0 && days <= 10;

  return (
    <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between gap-4 transition-colors hover:border-slate-300 dark:hover:border-slate-700">
      <div className="space-y-3">
        {/* Quiet 1-line provider kicker + verification text */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[260px]">
              {scholarship.providerName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{scholarship.providerType}</span>
            {scholarship.isDemoRecord && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-500 dark:text-slate-400">Demo Listing</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0 text-emerald-700 dark:text-emerald-400 font-medium">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{scholarship.verificationStatus}</span>
          </div>
        </div>

        {/* Primary Title */}
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
            <button
              type="button"
              onClick={() => onViewDetails(scholarship)}
              className="text-left hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              {scholarship.title}
            </button>
          </h3>
        </div>

        {/* Financial Benefit */}
        <p className="text-sm font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
          {scholarship.financialBenefit}
        </p>

        {/* Clean Unboxed Metadata Line */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          <span>{scholarship.educationLevels.join(', ')}</span>
          <span aria-hidden="true">·</span>
          <span>{scholarship.eligibleCourses.slice(0, 3).join(', ')}</span>
          <span aria-hidden="true">·</span>
          <span>States: {scholarship.eligibleStates.slice(0, 2).join(', ')}</span>
        </div>

        {/* Status & Transparent Eligibility Signal */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold ${
              scholarship.status === 'Open'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                : scholarship.status === 'Upcoming'
                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
            }`}
          >
            {scholarship.status === 'Open' ? 'Applications Open' : scholarship.status}
          </span>

          {isClosingSoon && scholarship.status === 'Open' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900 tabular-nums">
              <Clock className="h-3 w-3" />
              <span>Closing Soon · {days}d left</span>
            </span>
          )}

          {isAuthenticated && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold tabular-nums ${
                evaluation.matchGroup === 'matched'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                  : evaluation.matchGroup === 'possible'
                  ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}
            >
              {evaluation.matchGroup === 'matched' && <CheckCircle2 className="h-3.5 w-3.5" />}
              {evaluation.matchGroup === 'possible' && <HelpCircle className="h-3.5 w-3.5" />}
              {evaluation.matchGroup === 'not_matched' && <AlertCircle className="h-3.5 w-3.5" />}
              <span>
                {evaluation.matchGroup === 'matched'
                  ? `Strong Match (${evaluation.satisfiedCount}/${evaluation.totalCriteria} criteria)`
                  : evaluation.matchGroup === 'possible'
                  ? `Possible Match (${evaluation.satisfiedCount}/${evaluation.totalCriteria} confirmed)`
                  : 'Not Currently Matched'}
              </span>
            </span>
          )}
        </div>

        {/* Expandable WHY YOU MATCH / DON'T MATCH */}
        {isAuthenticated && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowReasons((s) => !s)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
            >
              <span>
                {evaluation.matchGroup === 'not_matched'
                  ? 'Why you do not currently match'
                  : 'Why you match & eligibility breakdown'}
              </span>
              {showReasons ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>

            {showReasons && (
              <div className="mt-2.5 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                {evaluation.reasonsMatched.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                      Criteria satisfied:
                    </p>
                    {evaluation.reasonsMatched.map((r, i) => (
                      <p key={i} className="text-slate-700 dark:text-slate-300">
                        ✓ {r}
                      </p>
                    ))}
                  </div>
                )}
                {evaluation.reasonsMissing.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-semibold text-amber-700 dark:text-amber-400">
                      Needs profile confirmation:
                    </p>
                    {evaluation.reasonsMissing.map((r, i) => (
                      <p key={i} className="text-slate-700 dark:text-slate-300">
                        ? {r}
                      </p>
                    ))}
                  </div>
                )}
                {evaluation.reasonsNotMatched.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-semibold text-red-700 dark:text-red-400">
                      Unmet criteria:
                    </p>
                    {evaluation.reasonsNotMatched.map((r, i) => (
                      <p key={i} className="text-slate-700 dark:text-slate-300">
                        ✕ {r}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Metadata & Action Row */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span>
            Deadline: <strong className="text-slate-800 dark:text-slate-200">{scholarship.applicationDeadline}</strong>
            {days !== null && days >= 0 ? ` (${days}d remaining)` : ''}
          </span>
          <span>Last verified on {scholarship.lastVerifiedDate}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onViewDetails(scholarship)}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            View Details
          </button>
          <button
            type="button"
            onClick={() => onViewDetails(scholarship)}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Check Eligibility
          </button>
          <button
            type="button"
            onClick={() => onToggleSave(scholarship.id)}
            className={`px-3 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              scholarship.isSaved
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>{scholarship.isSaved ? 'Saved' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleCompare(scholarship.id)}
            className={`px-3 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              isCompared
                ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            <span>{isCompared ? 'Comparing' : 'Compare'}</span>
          </button>
          <button
            type="button"
            onClick={() => onApply(scholarship)}
            className="ml-auto px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Apply Now</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}

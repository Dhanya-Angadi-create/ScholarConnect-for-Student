import React from 'react';
import { ArrowLeft, CheckCircle2, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { ScholarshipItem } from '../types/scholarship';

interface CompareViewProps {
  scholarships: ScholarshipItem[];
  onRemoveCompare: (id: number) => void;
  onBack: () => void;
  onViewDetails: (scholarship: ScholarshipItem) => void;
}

export function CompareView({
  scholarships,
  onRemoveCompare,
  onBack,
  onViewDetails,
}: CompareViewProps) {
  const { profile } = useAuth();
  const maxBenefit = Math.max(...scholarships.map((s) => s.benefitAmountInr), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Discovery</span>
          </button>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white">
            Compare Scholarships ({scholarships.length} / 4)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Side-by-side comparison of financial benefits, eligibility criteria, deadlines, and document requirements.
          </p>
        </div>
      </div>

      {scholarships.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No scholarships selected for comparison yet.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
          >
            Select Up to 4 Scholarships
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                <th className="p-4 text-xs font-semibold text-slate-500 dark:text-slate-400 w-44">
                  Comparison Criteria
                </th>
                {scholarships.map((s) => {
                  const isStrong = s.evaluation.matchGroup === 'matched';
                  const prefMatch = profile?.preferences?.some((p) =>
                    p.toLowerCase().includes(s.category.toLowerCase()) ||
                    p.toLowerCase().includes(s.providerType.toLowerCase())
                  );
                  return (
                    <th key={s.id} className="p-4 align-top min-w-[220px]">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {(isStrong || prefMatch) && (
                            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mb-1 inline-flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>{isStrong ? 'Best Eligibility Fit' : 'Matches Your Preference'}</span>
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => onViewDetails(s)}
                            className="text-sm font-bold text-slate-900 dark:text-white hover:text-blue-600 text-left block"
                          >
                            {s.title}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveCompare(s.id)}
                          aria-label="Remove from comparison"
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-300">Provider</td>
                {scholarships.map((s) => (
                  <td key={s.id} className="p-4 text-slate-700 dark:text-slate-300">
                    {s.providerName} ({s.providerType})
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-300">Amount / Benefit</td>
                {scholarships.map((s) => (
                  <td key={s.id} className="p-4 tabular-nums">
                    <span
                      className={`font-semibold ${
                        s.benefitAmountInr === maxBenefit && maxBenefit > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {s.financialBenefit}
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-300">Eligibility Status</td>
                {scholarships.map((s) => (
                  <td key={s.id} className="p-4">
                    <span className="font-semibold">
                      {s.evaluation.matchGroup === 'matched'
                        ? 'Strong Match'
                        : s.evaluation.matchGroup === 'possible'
                        ? 'Possible Match'
                        : 'Not Currently Matched'}
                    </span>
                    <span className="block text-slate-500 mt-0.5">
                      {s.eligibleStates.join(', ')} · {s.educationLevels.join(', ')}
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-300">Income Limit</td>
                {scholarships.map((s) => (
                  <td key={s.id} className="p-4 tabular-nums">
                    {s.eligibility?.maxFamilyIncome
                      ? `≤ ₹${s.eligibility.maxFamilyIncome.toLocaleString('en-IN')}`
                      : 'No income cap'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-300">Academic Requirement</td>
                {scholarships.map((s) => (
                  <td key={s.id} className="p-4 tabular-nums">
                    {s.eligibility?.minPercentage
                      ? `Min ${s.eligibility.minPercentage}%`
                      : 'Qualifying exam pass'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-300">Application Deadline</td>
                {scholarships.map((s) => (
                  <td key={s.id} className="p-4 tabular-nums font-medium">
                    {s.applicationDeadline}
                    {s.evaluation.daysRemaining !== null && s.evaluation.daysRemaining >= 0
                      ? ` (${s.evaluation.daysRemaining}d left)`
                      : ''}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-300">Required Documents</td>
                {scholarships.map((s) => (
                  <td key={s.id} className="p-4">
                    <ul className="space-y-1 list-disc list-inside text-slate-600 dark:text-slate-300">
                      {s.requiredDocuments.map((d) => (
                        <li key={d.id}>{d.documentLabel}</li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-300">Renewal Conditions</td>
                {scholarships.map((s) => (
                  <td key={s.id} className="p-4 text-slate-600 dark:text-slate-300">
                    {s.renewalCriteria}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 dark:text-slate-300">Application Process</td>
                {scholarships.map((s) => (
                  <td key={s.id} className="p-4">
                    <p className="mb-2">
                      {s.applicationMethod === 'internal_form'
                        ? 'Direct ScholarConnect Form'
                        : 'Official External Portal'}
                    </p>
                    <button
                      type="button"
                      onClick={() => onViewDetails(s)}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                    >
                      Open Details
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

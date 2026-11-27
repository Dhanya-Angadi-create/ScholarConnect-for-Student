import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Filter,
  HelpCircle,
  RotateCcw,
  Scale,
  Search,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { ScholarshipItem } from '../types/scholarship';
import { ScholarshipCard } from './ScholarshipCard';

interface DiscoveryPageProps {
  mode: 'discover' | 'match';
  scholarships: ScholarshipItem[];
  loading: boolean;
  initialCategory?: string;
  compareIds: number[];
  onToggleCompare: (id: number) => void;
  onOpenCompare: () => void;
  onToggleSave: (id: number) => void;
  onViewDetails: (scholarship: ScholarshipItem) => void;
  onApply: (scholarship: ScholarshipItem) => void;
  onSwitchMode: (mode: 'discover' | 'match') => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onGoProfile: () => void;
}

export function DiscoveryPage({
  mode,
  scholarships,
  loading,
  initialCategory,
  compareIds,
  onToggleCompare,
  onOpenCompare,
  onToggleSave,
  onViewDetails,
  onApply,
  onSwitchMode,
  onOpenAuth,
  onGoProfile,
}: DiscoveryPageProps) {
  const { user, profile } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState(initialCategory || 'all');
  const [providerFilter, setProviderFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [maxIncomeFilter, setMaxIncomeFilter] = useState('');
  const [minAmountFilter, setMinAmountFilter] = useState('');
  const [closingSoonOnly, setClosingSoonOnly] = useState(false);
  const [sortBy, setSortBy] = useState<
    'best_match' | 'deadline' | 'highest_benefit' | 'recently_verified' | 'newly_added'
  >('best_match');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  const resetFilters = () => {
    setSearchQuery('');
    setStateFilter('all');
    setCourseFilter('all');
    setLevelFilter('all');
    setCategoryFilter('all');
    setProviderFilter('all');
    setStatusFilter('all');
    setMethodFilter('all');
    setMaxIncomeFilter('');
    setMinAmountFilter('');
    setClosingSoonOnly(false);
    setSortBy('best_match');
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const maxInc = maxIncomeFilter ? Number(maxIncomeFilter) : null;
    const minAmt = minAmountFilter ? Number(minAmountFilter) : null;

    let list = scholarships.filter((s) => {
      if (q) {
        const hit =
          s.title.toLowerCase().includes(q) ||
          s.providerName.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.eligibleCourses.some((c) => c.toLowerCase().includes(q)) ||
          s.eligibleStates.some((st) => st.toLowerCase().includes(q));
        if (!hit) return false;
      }
      if (stateFilter !== 'all') {
        const matchState =
          s.eligibleStates.some((st) => st.toLowerCase() === 'all india') ||
          s.eligibleStates.some((st) => st.toLowerCase().includes(stateFilter.toLowerCase()));
        if (!matchState) return false;
      }
      if (courseFilter !== 'all') {
        const matchCourse =
          s.eligibleCourses.some((c) => c.toLowerCase() === 'all courses') ||
          s.eligibleCourses.some((c) => c.toLowerCase().includes(courseFilter.toLowerCase()));
        if (!matchCourse) return false;
      }
      if (levelFilter !== 'all') {
        if (!s.educationLevels.some((l) => l.toLowerCase().includes(levelFilter.toLowerCase()))) {
          return false;
        }
      }
      if (categoryFilter !== 'all' && s.category.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      if (providerFilter !== 'all' && s.providerType.toLowerCase() !== providerFilter.toLowerCase()) {
        return false;
      }
      if (statusFilter !== 'all' && s.status.toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }
      if (methodFilter !== 'all' && s.applicationMethod !== methodFilter) {
        return false;
      }
      if (maxInc && s.eligibility?.maxFamilyIncome && s.eligibility.maxFamilyIncome < maxInc) {
        return false;
      }
      if (minAmt && s.benefitAmountInr < minAmt) {
        return false;
      }
      if (closingSoonOnly) {
        const d = s.evaluation.daysRemaining;
        if (d === null || d < 0 || d > 14) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'deadline') return a.applicationDeadline.localeCompare(b.applicationDeadline);
      if (sortBy === 'highest_benefit') return b.benefitAmountInr - a.benefitAmountInr;
      if (sortBy === 'recently_verified') return b.lastVerifiedDate.localeCompare(a.lastVerifiedDate);
      if (sortBy === 'newly_added') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      const rank = { matched: 0, possible: 1, not_matched: 2 };
      const diff = rank[a.evaluation.matchGroup] - rank[b.evaluation.matchGroup];
      if (diff !== 0) return diff;
      return (b.evaluation.matchPercentage ?? 0) - (a.evaluation.matchPercentage ?? 0);
    });

    return list;
  }, [
    scholarships,
    searchQuery,
    stateFilter,
    courseFilter,
    levelFilter,
    categoryFilter,
    providerFilter,
    statusFilter,
    methodFilter,
    maxIncomeFilter,
    minAmountFilter,
    closingSoonOnly,
    sortBy,
  ]);

  const matchedGroup = filtered.filter((s) => s.evaluation.matchGroup === 'matched');
  const possibleGroup = filtered.filter((s) => s.evaluation.matchGroup === 'possible');
  const notMatchedGroup = filtered.filter((s) => s.evaluation.matchGroup === 'not_matched');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 pb-24">
      {/* Mode Switch + Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
            {mode === 'match' ? 'Find Scholarships for Me' : 'Explore All Scholarships'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {mode === 'match'
              ? 'Personalized rule-based recommendations grouped by exact eligibility verification.'
              : 'Search and filter verified central, state, university, corporate, and NGO scholarships.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
          <button
            type="button"
            onClick={() => onSwitchMode('match')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              mode === 'match'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Find Scholarships for Me</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('discover')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === 'discover'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Listings ({scholarships.length})
          </button>
        </div>
      </div>

      {/* Prompt to Sign In / Complete Profile in Match Mode */}
      {mode === 'match' && !user && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Sign in and create your student profile to unlock personalized eligibility matching
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              We match your state, course, academic score, and family income against every verified scheme rule.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenAuth('signup')}
            className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Create Student Profile
          </button>
        </div>
      )}

      {mode === 'match' && user && profile && profile.completionPercentage < 75 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-amber-900 dark:text-amber-200">
            Your profile is <strong>{profile.completionPercentage}%</strong> complete. Fill in missing academic or income fields to move scholarships from &ldquo;Possible&rdquo; to &ldquo;Matched&rdquo;.
          </p>
          <button
            type="button"
            onClick={onGoProfile}
            className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Complete Profile
          </button>
        </div>
      )}

      {/* Search & Sort Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by scholarship name, course, college, state or organization..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          aria-label="Sort scholarships"
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100"
        >
          <option value="best_match">Sort: Best Eligibility Match</option>
          <option value="deadline">Sort: Deadline Approaching</option>
          <option value="highest_benefit">Sort: Highest Financial Benefit</option>
          <option value="recently_verified">Sort: Recently Verified</option>
          <option value="newly_added">Sort: Newly Added</option>
        </select>
        <button
          type="button"
          onClick={() => setShowFiltersMobile((s) => !s)}
          className="lg:hidden px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium inline-flex items-center justify-center gap-2"
        >
          <Filter className="h-4 w-4" />
          <span>Filters</span>
        </button>
      </div>

      {/* Main Content + Sidebar */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Filter Sidebar */}
        <aside
          className={`lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 ${
            showFiltersMobile ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Filters</h2>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          </div>

          <FilterSelect
            label="Domicile State"
            value={stateFilter}
            onChange={setStateFilter}
            options={[
              ['all', 'All India / Any State'],
              ['Karnataka', 'Karnataka'],
              ['Maharashtra', 'Maharashtra'],
              ['Tamil Nadu', 'Tamil Nadu'],
              ['Telangana', 'Telangana'],
              ['Assam', 'Assam (North East)'],
              ['Delhi', 'Delhi'],
            ]}
          />
          <FilterSelect
            label="Education Level"
            value={levelFilter}
            onChange={setLevelFilter}
            options={[
              ['all', 'All Levels'],
              ['Higher Secondary', 'Higher Secondary (11–12)'],
              ['Diploma', 'Diploma'],
              ['Undergraduate', 'Undergraduate'],
              ['Postgraduate', 'Postgraduate'],
            ]}
          />
          <FilterSelect
            label="Course / Stream"
            value={courseFilter}
            onChange={setCourseFilter}
            options={[
              ['all', 'All Courses'],
              ['B.Tech', 'Engineering (B.Tech / B.E.)'],
              ['MBBS', 'Medical / MBBS / Healthcare'],
              ['B.Sc', 'Science (B.Sc / M.Sc)'],
              ['B.Com', 'Commerce / Arts (B.Com / B.A.)'],
              ['Diploma', 'Diploma'],
            ]}
          />
          <FilterSelect
            label="Category"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              ['all', 'All Categories'],
              ['Government', 'Government'],
              ['Merit-Based', 'Merit-Based'],
              ['Need-Based', 'Need-Based'],
              ['Private', 'Private / CSR'],
              ['Course-Specific', 'Course-Specific'],
              ['Institution-Specific', 'Institution-Specific'],
            ]}
          />
          <FilterSelect
            label="Provider Type"
            value={providerFilter}
            onChange={setProviderFilter}
            options={[
              ['all', 'All Providers'],
              ['Government', 'Central Government'],
              ['State Government', 'State Government'],
              ['NGO', 'NGO / Trust'],
              ['Corporate', 'Corporate CSR'],
            ]}
          />
          <FilterSelect
            label="Application Status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              ['all', 'Any Status'],
              ['Open', 'Open Applications'],
              ['Upcoming', 'Upcoming'],
              ['Closed', 'Closed'],
            ]}
          />
          <FilterSelect
            label="Application Method"
            value={methodFilter}
            onChange={setMethodFilter}
            options={[
              ['all', 'All Methods'],
              ['external_portal', 'Official External Portal'],
              ['internal_form', 'Direct on ScholarConnect'],
            ]}
          />

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Your Family Income (₹)
            </span>
            <input
              type="number"
              value={maxIncomeFilter}
              onChange={(e) => setMaxIncomeFilter(e.target.value)}
              placeholder="e.g. 250000"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Min Scholarship Amount (₹)
            </span>
            <input
              type="number"
              value={minAmountFilter}
              onChange={(e) => setMinAmountFilter(e.target.value)}
              placeholder="e.g. 25000"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs tabular-nums"
            />
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={closingSoonOnly}
              onChange={(e) => setClosingSoonOnly(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            <span>Closing within 14 days only</span>
          </label>
        </aside>

        {/* Results Area */}
        <div className="lg:col-span-9 space-y-8">
          {loading ? (
            <div className="grid md:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
              <p className="text-base font-semibold text-slate-900 dark:text-white">
                No scholarships match your current search filters.
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Try clearing a filter or searching with broader keywords.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                Reset All Filters
              </button>
            </div>
          ) : mode === 'match' && user ? (
            <div className="space-y-10">
              {/* GROUP 1: MATCHED OPPORTUNITIES */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    Group 1: Matched Opportunities ({matchedGroup.length})
                  </h2>
                </div>
                {matchedGroup.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                    No scholarships currently satisfy 100% of criteria with your current profile. Check Group 2 below for opportunities needing profile confirmation.
                  </p>
                ) : (
                  <div className="grid md:grid-cols-2 gap-5">
                    {matchedGroup.map((s) => (
                      <ScholarshipCard
                        key={s.id}
                        scholarship={s}
                        isAuthenticated={Boolean(user)}
                        isCompared={compareIds.includes(s.id)}
                        onToggleCompare={onToggleCompare}
                        onToggleSave={onToggleSave}
                        onViewDetails={onViewDetails}
                        onApply={onApply}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* GROUP 2: POSSIBLE OPPORTUNITIES */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <HelpCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    Group 2: Possible Opportunities — Needs Confirmation ({possibleGroup.length})
                  </h2>
                </div>
                {possibleGroup.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    All potential matches have been fully evaluated.
                  </p>
                ) : (
                  <div className="grid md:grid-cols-2 gap-5">
                    {possibleGroup.map((s) => (
                      <ScholarshipCard
                        key={s.id}
                        scholarship={s}
                        isAuthenticated={Boolean(user)}
                        isCompared={compareIds.includes(s.id)}
                        onToggleCompare={onToggleCompare}
                        onToggleSave={onToggleSave}
                        onViewDetails={onViewDetails}
                        onApply={onApply}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* GROUP 3: NOT CURRENTLY MATCHED */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    Group 3: Not Currently Matched ({notMatchedGroup.length})
                  </h2>
                </div>
                <div className="grid md:grid-cols-2 gap-5">
                  {notMatchedGroup.map((s) => (
                    <ScholarshipCard
                      key={s.id}
                      scholarship={s}
                      isAuthenticated={Boolean(user)}
                      isCompared={compareIds.includes(s.id)}
                      onToggleCompare={onToggleCompare}
                      onToggleSave={onToggleSave}
                      onViewDetails={onViewDetails}
                      onApply={onApply}
                    />
                  ))}
                </div>
              </section>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Showing {filtered.length} scholarship{filtered.length === 1 ? '' : 's'}
              </p>
              <div className="grid md:grid-cols-2 gap-5">
                {filtered.map((s) => (
                  <ScholarshipCard
                    key={s.id}
                    scholarship={s}
                    isAuthenticated={Boolean(user)}
                    isCompared={compareIds.includes(s.id)}
                    onToggleCompare={onToggleCompare}
                    onToggleSave={onToggleSave}
                    onViewDetails={onViewDetails}
                    onApply={onApply}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Docked Comparison Bar */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-2xl rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 text-white px-5 py-3 shadow-xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium tabular-nums">
            <Scale className="h-4 w-4 text-blue-400 shrink-0" />
            <span>{compareIds.length} of 4 scholarships selected for comparison</span>
          </div>
          <button
            type="button"
            onClick={onOpenCompare}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Compare Side-by-Side
          </button>
        </div>
      )}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: Array<[string, string]>;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
      >
        {options.map(([val, text]) => (
          <option key={val} value={val}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

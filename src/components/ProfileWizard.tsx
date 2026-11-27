import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Save, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { StudentProfile } from '../types/scholarship';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu & Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const PREFERENCE_OPTIONS = [
  'Government scholarships',
  'Private scholarships',
  'Merit-based scholarships',
  'Need-based scholarships',
  'College scholarships',
  'Course-specific scholarships',
];

interface ProfileWizardProps {
  onCompleteAndFind: () => void;
}

export function ProfileWizard({ onCompleteAndFind }: ProfileWizardProps) {
  const { profile, setProfile, user } = useAuth();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    fullName: profile?.fullName || user?.fullName || '',
    phone: profile?.phone || '',
    dateOfBirth: profile?.dateOfBirth || '',
    gender: profile?.gender || '',
    state: profile?.state || '',
    district: profile?.district || '',
    educationLevel: profile?.educationLevel || '',
    course: profile?.course || '',
    institution: profile?.institution || '',
    institutionType: profile?.institutionType || '',
    academicYear: profile?.academicYear || '',
    percentageOrCgpa:
      profile?.percentageOrCgpa !== null && profile?.percentageOrCgpa !== undefined
        ? String(profile.percentageOrCgpa)
        : '',
    scoreType: profile?.scoreType || 'percentage',
    boardOrUniversity: profile?.boardOrUniversity || '',
    annualFamilyIncome:
      profile?.annualFamilyIncome !== null && profile?.annualFamilyIncome !== undefined
        ? String(profile.annualFamilyIncome)
        : '',
    hasIncomeCertificate:
      profile?.hasIncomeCertificate === true
        ? 'yes'
        : profile?.hasIncomeCertificate === false
        ? 'no'
        : '',
    category: profile?.category || '',
    hasDisability: profile?.hasDisability || false,
    disabilityPercentage:
      profile?.disabilityPercentage !== null && profile?.disabilityPercentage !== undefined
        ? String(profile.disabilityPercentage)
        : '',
    preferences: profile?.preferences || [],
  });

  useEffect(() => {
    if (profile) {
      setForm({
        fullName: profile.fullName || user?.fullName || '',
        phone: profile.phone || '',
        dateOfBirth: profile.dateOfBirth || '',
        gender: profile.gender || '',
        state: profile.state || '',
        district: profile.district || '',
        educationLevel: profile.educationLevel || '',
        course: profile.course || '',
        institution: profile.institution || '',
        institutionType: profile.institutionType || '',
        academicYear: profile.academicYear || '',
        percentageOrCgpa:
          profile.percentageOrCgpa !== null && profile.percentageOrCgpa !== undefined
            ? String(profile.percentageOrCgpa)
            : '',
        scoreType: profile.scoreType || 'percentage',
        boardOrUniversity: profile.boardOrUniversity || '',
        annualFamilyIncome:
          profile.annualFamilyIncome !== null && profile.annualFamilyIncome !== undefined
            ? String(profile.annualFamilyIncome)
            : '',
        hasIncomeCertificate:
          profile.hasIncomeCertificate === true
            ? 'yes'
            : profile.hasIncomeCertificate === false
            ? 'no'
            : '',
        category: profile.category || '',
        hasDisability: profile.hasDisability || false,
        disabilityPercentage:
          profile.disabilityPercentage !== null && profile.disabilityPercentage !== undefined
            ? String(profile.disabilityPercentage)
            : '',
        preferences: profile.preferences || [],
      });
    }
  }, [profile, user]);

  const togglePreference = (pref: string) => {
    setForm((prev) => ({
      ...prev,
      preferences: prev.preferences.includes(pref)
        ? prev.preferences.filter((p) => p !== pref)
        : [...prev.preferences, pref],
    }));
  };

  const saveProfile = async (findAfter = false) => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const payload = {
        ...form,
        percentageOrCgpa: form.percentageOrCgpa === '' ? null : Number(form.percentageOrCgpa),
        annualFamilyIncome: form.annualFamilyIncome === '' ? null : Number(form.annualFamilyIncome),
        hasIncomeCertificate:
          form.hasIncomeCertificate === 'yes'
            ? true
            : form.hasIncomeCertificate === 'no'
            ? false
            : null,
        disabilityPercentage:
          form.disabilityPercentage === '' ? null : Number(form.disabilityPercentage),
      };
      const data = await apiFetch<{ profile: StudentProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setProfile(data.profile);
      setMessage('Student profile saved successfully.');
      if (findAfter) {
        onCompleteAndFind();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const completion = profile?.completionPercentage ?? 10;
  const steps = [
    'Personal Info',
    'Academic Details',
    'Financial Info',
    'Voluntary Eligibility',
    'Preferences',
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header & Completion Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Smart Student Profile
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Complete your profile to discover more scholarships tailored to your exact eligibility.
            </p>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 tabular-nums">
              {completion}%
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Profile Complete</p>
          </div>
        </div>
        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-blue-600 transition-all duration-300"
            style={{ width: `${completion}%` }}
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            Privacy first: We only collect fields required by verified scholarship eligibility rules. Sensitive fields are optional and never shared publicly.
          </span>
        </div>
      </div>

      {/* Step Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
        {steps.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              step === idx
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            0{idx + 1}. {label}
          </button>
        ))}
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Step Content */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        {step === 0 && (
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Full Name">
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </Field>
            <Field label="Contact Phone (Optional)">
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </Field>
            <Field label="Domicile State">
              <select
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="">Select state</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="District">
              <input
                type="text"
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                placeholder="e.g., Bengaluru Urban, Pune"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </Field>
            <Field label="Date of Birth (where schemes check age)">
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </Field>
            <Field label="Gender (used for women-specific schemes like Pragati / STEM Stars)">
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="">Prefer not to say / Select</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Current Education Level">
              <select
                value={form.educationLevel}
                onChange={(e) => setForm({ ...form, educationLevel: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="">Select level</option>
                <option value="Higher Secondary (11-12)">Higher Secondary (Class 11–12 / PUC)</option>
                <option value="Diploma">Diploma / Polytechnic</option>
                <option value="Undergraduate">Undergraduate (B.Tech / B.Sc / MBBS / B.Com / B.A.)</option>
                <option value="Postgraduate">Postgraduate (M.Tech / M.Sc / MBA / MD)</option>
              </select>
            </Field>
            <Field label="Course / Stream">
              <input
                type="text"
                value={form.course}
                onChange={(e) => setForm({ ...form, course: e.target.value })}
                placeholder="e.g., B.Tech / B.E., B.Sc, MBBS, B.Com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </Field>
            <Field label="College / Institution Name">
              <input
                type="text"
                value={form.institution}
                onChange={(e) => setForm({ ...form, institution: e.target.value })}
                placeholder="e.g., RV College of Engineering"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </Field>
            <Field label="Institution Type">
              <select
                value={form.institutionType}
                onChange={(e) => setForm({ ...form, institutionType: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="">Select institution type</option>
                <option value="Government">Government</option>
                <option value="Aided">Government-Aided</option>
                <option value="Private Recognized">Private Recognized (AICTE / UGC)</option>
              </select>
            </Field>
            <Field label="Current Academic Year">
              <select
                value={form.academicYear}
                onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="">Select year</option>
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="4th Year">4th Year</option>
                <option value="5th Year">5th Year</option>
              </select>
            </Field>
            <Field label="Board / University">
              <input
                type="text"
                value={form.boardOrUniversity}
                onChange={(e) => setForm({ ...form, boardOrUniversity: e.target.value })}
                placeholder="e.g., VTU, CBSE, Karnataka PU Board"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </Field>
            <Field label="Previous Examination Score">
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max={form.scoreType === 'cgpa' ? '10' : '100'}
                  value={form.percentageOrCgpa}
                  onChange={(e) => setForm({ ...form, percentageOrCgpa: e.target.value })}
                  placeholder={form.scoreType === 'cgpa' ? 'e.g., 8.6' : 'e.g., 84.5'}
                  className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                />
                <select
                  value={form.scoreType}
                  onChange={(e) =>
                    setForm({ ...form, scoreType: e.target.value as 'percentage' | 'cgpa' })
                  }
                  className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option value="percentage">%</option>
                  <option value="cgpa">CGPA (10pt)</option>
                </select>
              </div>
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Annual Family Income (in INR ₹)">
              <input
                type="number"
                min="0"
                step="5000"
                value={form.annualFamilyIncome}
                onChange={(e) => setForm({ ...form, annualFamilyIncome: e.target.value })}
                placeholder="e.g., 240000"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
              />
            </Field>
            <Field label="Do you have a valid Income Certificate?">
              <select
                value={form.hasIncomeCertificate}
                onChange={(e) => setForm({ ...form, hasIncomeCertificate: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="">Not confirmed yet</option>
                <option value="yes">Yes, valid income certificate available</option>
                <option value="no">No, not currently available</option>
              </select>
            </Field>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Only complete these optional fields if you want to match against official government or foundation schemes with category or disability eligibility rules.
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Category (Optional — only where official criteria require it)">
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option value="">Prefer not to specify</option>
                  <option value="General">General</option>
                  <option value="OBC">OBC</option>
                  <option value="SC">SC</option>
                  <option value="ST">ST</option>
                  <option value="EWS">EWS</option>
                  <option value="Minority">Minority</option>
                </select>
              </Field>
              <Field label="Benchmark Disability Eligibility (Voluntary)">
                <label className="flex items-center gap-2.5 py-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.hasDisability}
                    onChange={(e) => setForm({ ...form, hasDisability: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <span>Eligible under ≥40% benchmark disability (PwD) schemes</span>
                </label>
              </Field>
              {form.hasDisability && (
                <Field label="Disability Percentage (Optional)">
                  <input
                    type="number"
                    min="40"
                    max="100"
                    value={form.disabilityPercentage}
                    onChange={(e) => setForm({ ...form, disabilityPercentage: e.target.value })}
                    placeholder="e.g., 45"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums"
                  />
                </Field>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Which types of scholarships are you most interested in?
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              {PREFERENCE_OPTIONS.map((pref) => {
                const selected = form.preferences.includes(pref);
                return (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => togglePreference(pref)}
                    className={`p-3.5 rounded-xl border text-left text-sm font-medium transition-colors ${
                      selected
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {selected ? '✓ ' : ''}
                    {pref}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer Buttons */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Previous
              </button>
            )}
            {step < steps.length - 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-sm font-medium"
              >
                Next Step
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => saveProfile(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-white inline-flex items-center gap-1.5"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Saving...' : 'Save Profile'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveProfile(true)}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Sparkles className="h-4 w-4" />
              <span>Save &amp; Find Scholarships for Me</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</span>
      {children}
    </label>
  );
}

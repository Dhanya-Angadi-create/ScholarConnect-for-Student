import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Lock,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiFetch, getApiToken } from '../lib/api';
import type { StudentDocument } from '../types/scholarship';

const DOCUMENT_CATEGORIES = [
  {
    key: 'income_certificate',
    label: 'Income Certificate',
    why: 'Required by government and need-based trusts to verify annual household income ceiling.',
  },
  {
    key: 'marksheet',
    label: 'Previous Examination Marksheets',
    why: 'Verifies Class 10, Class 12, Diploma, or University percentage/CGPA cutoffs.',
  },
  {
    key: 'bonafide_certificate',
    label: 'Bonafide Certificate',
    why: 'Proves current full-time enrollment at a recognized school, college, or university.',
  },
  {
    key: 'college_id',
    label: 'College Identity Card / Fee Receipt',
    why: 'Confirms active admission and annual tuition fee structure.',
  },
  {
    key: 'category_certificate',
    label: 'Caste / Category Certificate',
    why: 'Only needed where a specific central or state welfare scheme requires category eligibility.',
  },
  {
    key: 'aadhaar',
    label: 'Aadhaar-Related Document',
    why: 'Only needed where official DBT portals (like NSP/SSP) require Aadhaar identity linkage.',
  },
  {
    key: 'bank_details',
    label: 'Bank Passbook / Proof',
    why: 'Used by scholarship portals for Direct Benefit Transfer (DBT) disbursement.',
  },
  {
    key: 'disability_certificate',
    label: 'Disability Certificate (UDID)',
    why: 'Only applicable when applying to designated differently-abled scholarship schemes.',
  },
  {
    key: 'photo',
    label: 'Passport-Size Photograph',
    why: 'Standard applicant identification on official portals and admit cards.',
  },
  {
    key: 'signature',
    label: 'Scanned Signature',
    why: 'Required for digital application declarations.',
  },
  {
    key: 'other',
    label: 'Other Supporting Document',
    why: 'Admission allotment letter, domicile certificate, or crisis documentation.',
  },
];

interface DocumentsViewProps {
  documents: StudentDocument[];
  onRefresh: () => Promise<void>;
}

export function DocumentsView({ documents, onRefresh }: DocumentsViewProps) {
  const [category, setCategory] = useState('income_certificate');
  const [expiresAt, setExpiresAt] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const selectedCatMeta = DOCUMENT_CATEGORIES.find((c) => c.key === category);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a PDF, JPG, PNG, or WEBP file (max 5 MB).');
      return;
    }
    setUploading(true);
    setError(null);
    setSuccess(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentCategory', category);
      if (expiresAt) formData.append('expiresAt', expiresAt);
      if (notes) formData.append('notes', notes);

      await apiFetch('/api/documents', {
        method: 'POST',
        body: formData,
      });

      setFile(null);
      setExpiresAt('');
      setNotes('');
      setSuccess('Document uploaded securely to your private vault.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleToggleVerify = async (doc: StudentDocument) => {
    try {
      await apiFetch(`/api/documents/${doc.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ verifiedByStudent: !doc.verifiedByStudent }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update verification.');
    }
  };

  const handleDownload = async (doc: StudentDocument) => {
    try {
      const token = getApiToken();
      const res = await fetch(`/api/documents/${doc.id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Download failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download document.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/documents/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete document.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
            Private Document Organizer
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Upload only documents required for scholarships you plan to apply for. Stored privately without public URLs.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900 shrink-0">
          <Lock className="h-3.5 w-3.5" />
          <span>Access-Controlled Private Storage</span>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Upload Form */}
        <form
          onSubmit={handleUpload}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Upload Document</h2>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
              {success}
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Document Category
            </span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              {DOCUMENT_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          {selectedCatMeta && (
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
              <strong className="text-slate-800 dark:text-slate-200">Why this is needed:</strong>{' '}
              {selectedCatMeta.why}
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Select File (PDF, JPG, PNG, WEBP · Max 5 MB)
            </span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 dark:file:bg-blue-950 dark:file:text-blue-300 hover:file:bg-blue-100"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Expiry Date (Optional — e.g. for annual Income Certificate)
            </span>
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Notes (Optional)
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Tahsildar RD certificate 2026"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </label>

          <button
            type="submit"
            disabled={uploading}
            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            <span>{uploading ? 'Uploading securely...' : 'Upload Document'}</span>
          </button>
        </form>

        {/* Uploaded Documents List */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
              Your Stored Documents ({documents.length})
            </h2>
          </div>

          {documents.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <FileText className="h-8 w-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No documents uploaded yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Upload your Income Certificate, Marksheet, or Bonafide letter to auto-check readiness on every scholarship.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {documents.map((doc) => {
                const catLabel =
                  DOCUMENT_CATEGORIES.find((c) => c.key === doc.documentCategory)?.label ||
                  doc.documentCategory;
                const isExpired =
                  doc.expiresAt && doc.expiresAt < new Date().toISOString().slice(0, 10);
                return (
                  <div
                    key={doc.id}
                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {catLabel}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 truncate tabular-nums">
                        {doc.fileName} · {(doc.fileSizeBytes / 1024).toFixed(1)} KB
                        {doc.expiresAt ? ` · Expires ${doc.expiresAt}` : ''}
                      </p>
                      {doc.notes && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">{doc.notes}</p>
                      )}
                      <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
                        {isExpired ? (
                          <span className="text-amber-700 dark:text-amber-400 font-semibold">
                            ○ Expired — Please upload renewed copy
                          </span>
                        ) : doc.verifiedByStudent ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verified by student
                          </span>
                        ) : (
                          <span className="text-blue-700 dark:text-blue-400 font-semibold">
                            ✓ Uploaded (click verify once checked)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleVerify(doc)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {doc.verifiedByStudent ? 'Unverify' : 'Verify'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(doc)}
                        aria-label="Download document"
                        className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(doc.id)}
                        aria-label="Delete document"
                        className="p-2 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

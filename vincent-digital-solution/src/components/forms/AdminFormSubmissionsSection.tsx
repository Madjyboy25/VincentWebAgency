import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Inbox,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Save,
  Search,
  Tag,
  X,
} from 'lucide-react';
import {
  FORM_SUBMISSION_STATUS_META,
  subscribeToAllFormSubmissions,
  updateFormSubmissionStatusAndNotes,
} from '../../services/formSubmissionService';
import type {
  FormSubmissionRecord,
  FormSubmissionStatus,
} from '../../types/formSubmission';
import { formatFirebaseError, formatTimestamp } from '../../utils/referralUtils';
import type { ToastTone } from '../referral/ToastBanner';

interface AdminFormSubmissionsSectionProps {
  onNotify: (tone: ToastTone, text: string) => void;
}

type StatusFilter = 'all' | FormSubmissionStatus;

const STATUS_OPTIONS: FormSubmissionStatus[] = [
  'new',
  'reviewed',
  'contacted',
  'converted',
  'archived',
];

export default function AdminFormSubmissionsSection({
  onNotify,
}: AdminFormSubmissionsSectionProps) {
  const [submissions, setSubmissions] = useState<FormSubmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<FormSubmissionStatus>('new');
  const [draftNotes, setDraftNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const unsub = subscribeToAllFormSubmissions(
      (items) => {
        setSubmissions(items);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setError(formatFirebaseError(err));
      }
    );
    return () => unsub();
  }, []);

  const selectedRecord = useMemo(
    () => (selectedId ? submissions.find((s) => s.id === selectedId) || null : null),
    [selectedId, submissions]
  );

  const openDetailModal = (record: FormSubmissionRecord) => {
    setSelectedId(record.id);
    setDraftStatus(record.status);
    setDraftNotes(record.adminNotes || '');
  };

  const closeDetailModal = () => {
    setSelectedId(null);
  };

  const categoryChoices = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of submissions) {
      map.set(s.categorySlug, s.categoryName);
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [submissions]);

  const stats = useMemo(() => {
    const total = submissions.length;
    const newCount = submissions.filter((s) => s.status === 'new').length;
    const contacted = submissions.filter((s) => s.status === 'contacted').length;
    const converted = submissions.filter((s) => s.status === 'converted').length;
    const withReferral = submissions.filter((s) => Boolean(s.referralCode)).length;
    return { total, newCount, contacted, converted, withReferral };
  }, [submissions]);

  const filteredSubmissions = useMemo(() => {
    const term = search.trim().toLowerCase();
    return submissions.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && s.categorySlug !== categoryFilter) return false;
      if (!term) return true;
      const haystack = [
        s.fullName,
        s.businessName,
        s.email,
        s.phone,
        s.serviceArea,
        s.categoryName,
        s.referralCode,
        s.adminNotes,
        ...s.answers.map((a) => `${a.label} ${a.value}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [submissions, statusFilter, categoryFilter, search]);

  const handleSaveDetails = async () => {
    if (!selectedRecord) return;
    setSaving(true);
    try {
      await updateFormSubmissionStatusAndNotes(selectedRecord.id, {
        status: draftStatus,
        adminNotes: draftNotes,
      });
      onNotify(
        'success',
        `Updated submission for ${selectedRecord.businessName || selectedRecord.fullName}.`
      );
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-800 flex items-start gap-3"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-bold">Could not load form submissions</p>
            <p className="text-xs mt-1">{error}</p>
            <p className="text-xs mt-1 text-red-700">
              Make sure you published the updated <span className="font-mono">firestore.rules</span>{' '}
              (including the <span className="font-mono">formSubmissions</span> collection) in
              Firebase Console.
            </p>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Total Submissions</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-blue-950">
            {stats.total}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">New (Unread)</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-orange-600">
            {stats.newCount}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Contacted</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-indigo-700">
            {stats.contacted}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Converted</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-emerald-700">
            {stats.converted}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 col-span-2 md:col-span-1">
          <p className="text-xs font-medium text-slate-500">With Referral Code</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-blue-700">
            {stats.withReferral}
          </p>
        </div>
      </div>

      {/* Submissions Table Card */}
      <div className="bg-white rounded-[2rem] border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-5 md:p-6 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          {/* Status Filter Tabs */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
            {(
              [
                ['all', 'All'],
                ['new', 'New'],
                ['reviewed', 'Reviewed'],
                ['contacted', 'Contacted'],
                ['converted', 'Converted'],
                ['archived', 'Archived'],
              ] as [StatusFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === key
                    ? 'bg-white text-blue-950 shadow-sm'
                    : 'text-slate-600 hover:text-blue-950'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Category Filter */}
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-700 focus:border-blue-950 focus:bg-white focus:outline-none cursor-pointer"
            >
              <option value="all">All Categories</option>
              {categoryChoices.map(([slug, name]) => (
                <option key={slug} value={slug}>
                  {name}
                </option>
              ))}
            </select>

            {/* Search */}
            <div className="relative w-full sm:w-72">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, business, email, answers..."
                aria-label="Search form submissions"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3" aria-busy="true">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredSubmissions.length === 0 ? (
          <div className="p-12 text-center">
            <Inbox size={32} className="mx-auto text-slate-300 mb-3" />
            <p className="text-base font-bold text-blue-950">No matching form submissions</p>
            <p className="text-sm text-slate-500 mt-1">
              {submissions.length === 0
                ? 'When visitors submit the Contact form or any of your 11 industry quote forms, their answers will appear right here and also email contact@vincentwebagency.com.'
                : 'Try clearing your search or selecting another status or category filter.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-3.5 px-4">Submitted</th>
                  <th className="py-3.5 px-3">Category</th>
                  <th className="py-3.5 px-3">Name &amp; Business</th>
                  <th className="py-3.5 px-3">Contact</th>
                  <th className="py-3.5 px-3">Referral Code</th>
                  <th className="py-3.5 px-3">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredSubmissions.map((item) => {
                  const statusMeta =
                    FORM_SUBMISSION_STATUS_META[item.status] || FORM_SUBMISSION_STATUS_META.new;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => openDetailModal(item)}
                      className={`hover:bg-slate-50/90 transition-colors cursor-pointer ${
                        item.status === 'new' ? 'bg-orange-50/25' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 font-medium">
                        {formatTimestamp(item.createdAt)}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-lg bg-blue-50 border border-blue-100 px-2.5 py-1 text-[11px] font-bold text-blue-900">
                          {item.categoryName}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-bold text-slate-900 whitespace-nowrap">
                          {item.businessName || item.fullName}
                        </p>
                        {item.businessName && (
                          <p className="text-[11px] text-slate-500 whitespace-nowrap">
                            {item.fullName}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="text-slate-700 font-medium whitespace-nowrap">{item.email}</p>
                        <p className="text-[11px] text-slate-500 whitespace-nowrap">{item.phone}</p>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {item.referralCode ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-orange-50 border border-orange-200 px-2 py-0.5 font-mono font-bold text-orange-800">
                            <Tag size={11} />
                            {item.referralCode}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-bold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => openDetailModal(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-blue-950 hover:text-blue-950 cursor-pointer"
                        >
                          <Eye size={13} />
                          View Answers
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Submission Detail & Answers Modal */}
      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={closeDetailModal}
        >
          <div
            className="bg-white rounded-[2rem] border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-5 bg-blue-950 text-white flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-orange-400">
                    {selectedRecord.categoryName}
                  </span>
                  <span className="text-blue-300 text-xs">·</span>
                  <span className="text-xs text-blue-200">
                    {formatTimestamp(selectedRecord.createdAt)}
                  </span>
                </div>
                <h3 className="text-xl font-display font-extrabold">
                  {selectedRecord.businessName || selectedRecord.fullName}
                </h3>
                {selectedRecord.businessName && (
                  <p className="text-sm text-blue-200 mt-0.5">{selectedRecord.fullName}</p>
                )}
              </div>
              <button
                type="button"
                onClick={closeDetailModal}
                aria-label="Close submission details"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              {/* Contact & Quick Info Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={`mailto:${selectedRecord.email}`}
                  className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition-colors"
                >
                  <Mail size={16} className="text-blue-700 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Email
                    </p>
                    <p className="text-sm font-bold text-blue-950 truncate">
                      {selectedRecord.email}
                    </p>
                  </div>
                </a>

                <a
                  href={`tel:${selectedRecord.phone}`}
                  className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition-colors"
                >
                  <Phone size={16} className="text-orange-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Phone
                    </p>
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {selectedRecord.phone}
                    </p>
                  </div>
                </a>

                {selectedRecord.serviceArea && (
                  <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <MapPin size={16} className="text-emerald-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Service Area
                      </p>
                      <p className="text-sm font-semibold text-slate-800">
                        {selectedRecord.serviceArea}
                      </p>
                    </div>
                  </div>
                )}

                {selectedRecord.referralCode && (
                  <div className="flex items-center gap-3 p-3.5 rounded-xl bg-orange-50 border border-orange-200">
                    <Tag size={16} className="text-orange-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-orange-700">
                        Referral Code Provided
                      </p>
                      <p className="text-sm font-mono font-extrabold text-orange-900">
                        {selectedRecord.referralCode}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Email Notification Badge */}
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <CheckCircle2
                  size={14}
                  className={selectedRecord.emailNotified ? 'text-emerald-600' : 'text-slate-400'}
                />
                <span>
                  {selectedRecord.emailNotified
                    ? 'Email notification sent to contact@vincentwebagency.com'
                    : 'Saved in dashboard (email notification pending or unconfigured)'}
                </span>
              </div>

              {/* Full Submitted Answers */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-black uppercase tracking-widest text-slate-500">
                  Submitted Form Answers ({selectedRecord.answers.length})
                </h4>
                {selectedRecord.answers.length === 0 ? (
                  <p className="text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4">
                    No additional answers were included with this submission.
                  </p>
                ) : (
                  <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                    {selectedRecord.answers.map((ans, idx) => (
                      <div
                        key={`${ans.label}-${idx}`}
                        className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-4 bg-white"
                      >
                        <div className="text-xs font-bold text-slate-500">{ans.label}</div>
                        <div className="sm:col-span-2 text-sm font-medium text-slate-900 whitespace-pre-wrap break-words">
                          {ans.value}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Admin Status & Private Notes */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
                <h4 className="text-xs font-black uppercase tracking-widest text-blue-950">
                  Admin Status &amp; Private Notes
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600">Lead Status</label>
                    <select
                      value={draftStatus}
                      onChange={(e) => setDraftStatus(e.target.value as FormSubmissionStatus)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-blue-950 focus:outline-none cursor-pointer"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {FORM_SUBMISSION_STATUS_META[opt].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-xs font-bold text-slate-600">
                      Private Notes (Admin Only)
                    </label>
                    <textarea
                      rows={3}
                      value={draftNotes}
                      onChange={(e) => setDraftNotes(e.target.value)}
                      placeholder="Follow-up dates, quote sent, preview link, or next steps..."
                      className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 focus:border-blue-950 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={closeDetailModal}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveDetails}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-950 hover:bg-blue-900 disabled:opacity-60 px-5 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
                  >
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

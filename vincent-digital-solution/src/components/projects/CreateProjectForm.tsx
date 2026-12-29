import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  FolderPlus,
  Link2,
  Loader2,
  Lock,
  SearchCheck,
  Settings2,
} from 'lucide-react';
import { createProject, fetchReferralsByReferrer } from '../../services/projectService';
import { verifyReferralCode } from '../../services/referralService';
import type { ManagedProjectStatus, ProjectCategory } from '../../types/project';
import type { ReferralRecord, VerifiedReferrerResult } from '../../types/referral';
import {
  formatManagedProjectStatus,
  PROJECT_CATEGORIES,
  PROJECT_STATUSES,
} from '../../utils/projectUtils';
import {
  formatCurrency,
  formatFirebaseError,
  parseProjectPriceInput,
} from '../../utils/referralUtils';

interface CreateProjectFormProps {
  adminUid: string;
  adminEmail: string;
  onCancel: () => void;
  onCreatedAndOpen: (projectDocId: string) => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export default function CreateProjectForm({
  adminUid,
  adminEmail,
  onCancel,
  onCreatedAndOpen,
  onNotify,
}: CreateProjectFormProps) {
  // Section A: Client Info
  const [businessName, setBusinessName] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');

  // Section B: Project Details
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('Business Website');
  const [objective, setObjective] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');

  // Section C: Project Settings & Optional Referral Association
  const [status, setStatus] = useState<ManagedProjectStatus>('pending');
  const [referralCodeInput, setReferralCodeInput] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [referralCheck, setReferralCheck] = useState<VerifiedReferrerResult | null>(null);
  const [referrerReferrals, setReferrerReferrals] = useState<ReferralRecord[]>([]);
  const [selectedReferralId, setSelectedReferralId] = useState('');

  // Section D: Private Admin Notes
  const [privateAdminNotes, setPrivateAdminNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Post-creation success view with generated tracking ID
  const [createdResult, setCreatedResult] = useState<{
    projectDocId: string;
    trackingId: string;
    title: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleVerifyReferral = async () => {
    setFormError(null);
    const trimmed = referralCodeInput.trim();
    if (!trimmed) {
      setReferralCheck(null);
      setReferrerReferrals([]);
      setSelectedReferralId('');
      return;
    }

    setVerifyingCode(true);
    try {
      const result = await verifyReferralCode(trimmed);
      setReferralCheck(result);
      if (result.valid && result.referrer) {
        const list = await fetchReferralsByReferrer(result.referrer.uid);
        setReferrerReferrals(list);
        if (list.length === 1) {
          setSelectedReferralId(list[0].id);
        } else {
          setSelectedReferralId('');
        }
        onNotify('success', `Referral code verified (${result.referrer.fullName}).`);
      } else {
        setReferrerReferrals([]);
        setSelectedReferralId('');
        onNotify('error', result.error || 'Referral code not found.');
      }
    } catch (err) {
      const msg = formatFirebaseError(err);
      setReferralCheck({ valid: false, code: trimmed, error: msg });
      setReferrerReferrals([]);
      setSelectedReferralId('');
      onNotify('error', msg);
    } finally {
      setVerifyingCode(false);
    }
  };

  const copyText = async (text: string, which: 'id' | 'link') => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      if (which === 'id') {
        setCopiedId(true);
        window.setTimeout(() => setCopiedId(false), 2500);
        onNotify('success', 'Project ID copied to clipboard.');
      } else {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2500);
        onNotify('success', 'Client tracking link copied to clipboard.');
      }
    } catch {
      onNotify('error', 'Could not copy automatically. Please highlight and copy the Project ID.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedPrice = parseProjectPriceInput(priceInput);
    if (!parsedPrice) {
      setFormError('Please enter a valid Agreed Project Price greater than $0.00.');
      return;
    }

    if (referralCodeInput.trim() && !referralCheck?.valid) {
      setFormError(
        'Please click "Verify Code" to validate the entered referral code, or clear the field if this project was not referred.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await createProject(adminUid, adminEmail, {
        businessName,
        clientName,
        clientEmail,
        clientPhone,
        title,
        category,
        objective,
        agreedPrice: parsedPrice,
        startDate,
        expectedDeliveryDate,
        status,
        referralCode: referralCheck?.valid ? referralCheck.code : '',
        referralId: referralCheck?.valid ? selectedReferralId : '',
        referrerId: referralCheck?.valid && referralCheck.referrer ? referralCheck.referrer.uid : '',
        referrerName:
          referralCheck?.valid && referralCheck.referrer ? referralCheck.referrer.fullName : '',
        privateAdminNotes,
      });

      setCreatedResult({
        projectDocId: result.projectDocId,
        trackingId: result.trackingId,
        title: title.trim(),
      });
      onNotify('success', `Project created with Tracking ID ${result.trackingId}.`);
    } catch (err) {
      const msg = formatFirebaseError(err);
      setFormError(msg);
      onNotify('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (createdResult) {
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/track-project?id=${encodeURIComponent(createdResult.trackingId)}`
        : `/track-project?id=${encodeURIComponent(createdResult.trackingId)}`;

    return (
      <div className="bg-white rounded-[2rem] border border-emerald-200 p-7 md:p-10 shadow-sm max-w-2xl mx-auto space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 size={26} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Project Created Successfully
            </p>
            <h2 className="text-2xl font-display font-extrabold text-blue-950 mt-1">
              {createdResult.title}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Share this permanent, collision-resistant Project ID with your client so they can
              track progress, view updates, and submit edit requests—no account required.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-blue-950 text-white p-6 space-y-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-orange-400">
              CLIENT PROJECT TRACKING ID
            </p>
            <p className="mt-2 font-mono text-3xl sm:text-4xl font-extrabold tracking-wider">
              {createdResult.trackingId}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => copyText(createdResult.trackingId, 'id')}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 transition-colors cursor-pointer"
            >
              {copiedId ? <Check size={16} /> : <Copy size={16} />}
              {copiedId ? 'Copied ID!' : 'Copy Project ID'}
            </button>

            <button
              type="button"
              onClick={() => copyText(shareUrl, 'link')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              {copiedLink ? <Check size={16} /> : <Link2 size={16} />}
              {copiedLink ? 'Copied Tracking Link!' : 'Copy Client Tracking Link'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-950 hover:text-blue-950 cursor-pointer"
          >
            Back to Projects List
          </button>
          <button
            type="button"
            onClick={() => onCreatedAndOpen(createdResult.projectDocId)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-950 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-900 cursor-pointer"
          >
            Open Project Management
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-[2rem] border border-slate-200 p-6 md:p-8 shadow-sm space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-5">
        <div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-950 mb-2 cursor-pointer"
          >
            <ArrowLeft size={14} />
            Back to Projects
          </button>
          <h2 className="text-xl md:text-2xl font-display font-bold text-blue-950 flex items-center gap-2">
            <FolderPlus size={22} className="text-orange-600" />
            Create New Client Project
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            A unique public tracking ID (<span className="font-mono">VWA-YYYY-XXXXXX</span>) will be
            automatically generated upon creation.
          </p>
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm font-medium text-red-800 flex items-start gap-2.5"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-600" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Section A: Client Information */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Building2 size={18} className="text-orange-600" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-blue-950">
              A. Client Information
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Supports both business clients and individual clients. Client email and phone remain
            strictly private and are never displayed on the public tracking page.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="proj-business-name"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Business Name{' '}
                <span className="text-xs font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="proj-business-name"
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. ABC Plumbing LLC (leave blank for individual)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="proj-client-name"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Client / Business Owner Full Name <span className="text-orange-600">*</span>
              </label>
              <input
                id="proj-client-name"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. John Smith"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="proj-client-email"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Email Address <span className="text-orange-600">*</span>
              </label>
              <input
                id="proj-client-email"
                type="email"
                required
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="client@example.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="proj-client-phone"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Phone Number <span className="text-orange-600">*</span>
              </label>
              <input
                id="proj-client-phone"
                type="tel"
                required
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="(555) 123-4567"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Section B: Project Details */}
        <section className="space-y-4 pt-6 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-orange-600" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-blue-950">
              B. Project Details
            </h3>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="proj-title"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Project Title <span className="text-orange-600">*</span>
              </label>
              <input
                id="proj-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. ABC Plumbing Website"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="proj-category"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Project Category <span className="text-orange-600">*</span>
              </label>
              <select
                id="proj-category"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              >
                {PROJECT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="proj-objective"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Project Objective <span className="text-orange-600">*</span>
              </label>
              <textarea
                id="proj-objective"
                required
                rows={4}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="Detailed description of what the client wants and what Vincent Web Agency has agreed to deliver..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
              <p className="text-xs text-slate-500 mt-1">
                Visible to the client on their Track My Project page.
              </p>
            </div>

            <div>
              <label
                htmlFor="proj-price"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Agreed Project Price (USD) <span className="text-orange-600">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-slate-400">
                  $
                </span>
                <input
                  id="proj-price"
                  type="number"
                  inputMode="decimal"
                  min="1"
                  max="1000000"
                  step="0.01"
                  required
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder="500.00"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-4 py-3 font-mono tabular-nums text-sm font-bold text-blue-950 placeholder:font-normal placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none"
                />
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Visible to the client; editable only by administrators.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="proj-start-date"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Project Start Date <span className="text-orange-600">*</span>
                </label>
                <input
                  id="proj-start-date"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="proj-delivery-date"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Expected Delivery{' '}
                  <span className="text-xs font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="proj-delivery-date"
                  type="date"
                  value={expectedDeliveryDate}
                  onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section C: Project Settings & Optional Referral Association */}
        <section className="space-y-4 pt-6 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <Settings2 size={18} className="text-orange-600" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-blue-950">
              C. Project Settings &amp; Referral Link
            </h3>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="proj-status"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Initial Project Status
              </label>
              <select
                id="proj-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ManagedProjectStatus)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {formatManagedProjectStatus(s)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="proj-referral-code"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Referral Code{' '}
                <span className="text-xs font-normal text-slate-400">(optional)</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="proj-referral-code"
                  type="text"
                  value={referralCodeInput}
                  onChange={(e) => {
                    setReferralCodeInput(e.target.value);
                    setReferralCheck(null);
                    setReferrerReferrals([]);
                    setSelectedReferralId('');
                  }}
                  placeholder="e.g. MV4821"
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-sm uppercase tracking-wider text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  disabled={verifyingCode || !referralCodeInput.trim()}
                  onClick={handleVerifyReferral}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-950 px-4 py-3 text-xs font-bold text-white hover:bg-blue-900 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {verifyingCode ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <SearchCheck size={14} />
                  )}
                  Verify Code
                </button>
              </div>
            </div>
          </div>

          {referralCheck && !referralCheck.valid && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              {referralCheck.error || 'Invalid referral code.'}
            </div>
          )}

          {referralCheck?.valid && referralCheck.referrer && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-emerald-900 inline-flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-700" />
                  Referrer Verified: {referralCheck.referrer.fullName} ({referralCheck.code})
                </span>
                <span className="text-emerald-800">
                  Private internal link · Never shown publicly
                </span>
              </div>

              {referrerReferrals.length > 0 ? (
                <div>
                  <label
                    htmlFor="proj-referral-record"
                    className="block text-xs font-semibold text-emerald-950 mb-1"
                  >
                    Associate with Existing Referral Record (no duplicate created)
                  </label>
                  <select
                    id="proj-referral-record"
                    value={selectedReferralId}
                    onChange={(e) => setSelectedReferralId(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-950 focus:outline-none"
                  >
                    <option value="">— Do not link a specific referral record yet —</option>
                    {referrerReferrals.map((ref) => (
                      <option key={ref.id} value={ref.id}>
                        {ref.referredBusinessName} ({ref.businessOwnerName}) · Status: {ref.status}
                        {ref.originalProjectPrice
                          ? ` · ${formatCurrency(ref.originalProjectPrice)}`
                          : ''}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-emerald-900/80 mt-1.5">
                    When this project is marked Completed, the linked referral&apos;s project
                    completion status updates automatically—commissions still require full client
                    payment and manual admin approval.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-emerald-900">
                  No existing referral records found for this referrer yet. The referrer code will
                  be noted internally without creating a duplicate referral record.
                </p>
              )}
            </div>
          )}
        </section>

        {/* Section D: Private Admin Notes */}
        <section className="space-y-3 pt-6 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock size={17} className="text-blue-950" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-blue-950">
                D. Private Admin Notes
              </h3>
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Admin-Only · Protected by Firestore Rules
            </span>
          </div>

          <textarea
            id="proj-private-notes"
            rows={4}
            value={privateAdminNotes}
            onChange={(e) => setPrivateAdminNotes(e.target.value)}
            placeholder="Special agreements, negotiations, payment arrangements, client preferences, internal reminders..."
            className="w-full rounded-xl border border-slate-200 bg-amber-50/40 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none"
          />
          <p className="text-xs text-slate-500">
            Stored strictly in the admin-only <span className="font-mono">projects</span> collection
            and never copied to the client tracking view.
          </p>
        </section>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-orange-600 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Creating Project...
              </>
            ) : (
              <>
                <FolderPlus size={16} />
                Create Project &amp; Generate ID
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

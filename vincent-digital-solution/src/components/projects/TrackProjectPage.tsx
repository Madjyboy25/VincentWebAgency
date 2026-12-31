import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  FolderSearch,
  History,
  Image as ImageIcon,
  Info,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  PauseCircle,
  Phone,
  RefreshCw,
  Send,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { PageSeo } from '../../seo/PageSeo';
import {
  downloadProjectHandoverGuidePdf,
  fetchVerifiedRevisionRequests,
  lookupPublicProjectByTrackingId,
  requestProjectVerificationCode,
  sendHandoverGuideToClientEmail,
  submitVerifiedRevisionRequest,
  subscribeToProjectPublicHistory,
  subscribeToProjectUpdates,
  subscribeToPublicProject,
  verifyProjectEmailCode,
} from '../../services/projectService';
import type {
  ManagedProjectStatus,
  MilestoneStatus,
  ProjectPublicHistoryItem,
  ProjectRevisionRequest,
  ProjectUpdateItem,
  PublicProjectView,
  RevisionRequestStatus,
} from '../../types/project';
import {
  compressImageFileToDataUrl,
  ensureDomainMilestone,
  formatDateString,
  formatDateTimeTimestamp,
  formatManagedProjectStatus,
  formatMilestoneStatus,
  formatRevisionStatus,
  isSafeExternalHttpsUrl,
  isSafeInlineImageDataUrl,
  isValidTrackingId,
  normalizeTrackingId,
} from '../../utils/projectUtils';
import { formatCurrency, formatFirebaseError } from '../../utils/referralUtils';

const PROJECT_STATUS_STYLES: Record<
  ManagedProjectStatus,
  { dot: string; bg: string; text: string; border: string }
> = {
  pending: {
    dot: 'bg-amber-500',
    bg: 'bg-amber-50',
    text: 'text-amber-900',
    border: 'border-amber-200',
  },
  in_progress: {
    dot: 'bg-blue-600',
    bg: 'bg-blue-50',
    text: 'text-blue-900',
    border: 'border-blue-200',
  },
  on_hold: {
    dot: 'bg-slate-400',
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-200',
  },
  completed: {
    dot: 'bg-emerald-600',
    bg: 'bg-emerald-50',
    text: 'text-emerald-900',
    border: 'border-emerald-200',
  },
  cancelled: {
    dot: 'bg-red-600',
    bg: 'bg-red-50',
    text: 'text-red-900',
    border: 'border-red-200',
  },
};

const REVISION_STATUS_STYLES: Record<RevisionRequestStatus, string> = {
  submitted: 'bg-amber-50 text-amber-900 border-amber-200',
  under_review: 'bg-blue-50 text-blue-900 border-blue-200',
  approved: 'bg-indigo-50 text-indigo-900 border-indigo-200',
  in_progress: 'bg-sky-50 text-sky-900 border-sky-200',
  completed: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  declined: 'bg-red-50 text-red-800 border-red-200',
};

function renderMilestoneIcon(status: MilestoneStatus) {
  if (status === 'completed') {
    return (
      <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
        <CheckCircle2 size={16} />
      </div>
    );
  }
  if (status === 'in_progress') {
    return (
      <div className="w-8 h-8 rounded-full bg-orange-500 text-white flex items-center justify-center shrink-0 ring-4 ring-orange-100 shadow-sm">
        <Clock size={16} />
      </div>
    );
  }
  if (status === 'on_hold') {
    return (
      <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-700 border border-amber-300 flex items-center justify-center shrink-0">
        <PauseCircle size={16} />
      </div>
    );
  }
  return (
    <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 border border-slate-200 flex items-center justify-center shrink-0">
      <Circle size={14} />
    </div>
  );
}

export default function TrackProjectPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialParamId = searchParams.get('id') || '';

  const [trackingIdInput, setTrackingIdInput] = useState(initialParamId);
  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [activeTrackingId, setActiveTrackingId] = useState<string | null>(null);
  const [project, setProject] = useState<PublicProjectView | null>(null);
  const [updates, setUpdates] = useState<ProjectUpdateItem[]>([]);
  const [revisionRequests, setRevisionRequests] = useState<ProjectRevisionRequest[]>([]);
  const [history, setHistory] = useState<ProjectPublicHistoryItem[]>([]);
  const [copiedId, setCopiedId] = useState(false);

  // Email Code Verification State (token kept strictly in React memory, never localStorage)
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [verifiedEmailMask, setVerifiedEmailMask] = useState<string>('');
  const [codeSent, setCodeSent] = useState(false);
  const [sentEmailMask, setSentEmailMask] = useState<string>('');
  const [codeInput, setCodeInput] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);

  // Client Edit Request Form State
  const [reqTitle, setReqTitle] = useState('');
  const [reqPage, setReqPage] = useState('');
  const [reqDescription, setReqDescription] = useState('');
  const [attachmentMode, setAttachmentMode] = useState<'none' | 'image' | 'link'>('none');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [compressingImg, setCompressingImg] = useState(false);
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [requestFeedback, setRequestFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  // Website Handover Guide PDF & Email State
  const [sendingGuideEmail, setSendingGuideEmail] = useState(false);
  const [downloadingGuidePdf, setDownloadingGuidePdf] = useState(false);
  const [guideEmailFeedback, setGuideEmailFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  const resetVerificationState = () => {
    setVerificationToken(null);
    setVerifiedEmailMask('');
    setCodeSent(false);
    setSentEmailMask('');
    setCodeInput('');
    setVerificationError(null);
    setRevisionRequests([]);
  };

  const runLookup = async (rawId: string, syncUrl: boolean) => {
    const normalized = normalizeTrackingId(rawId);
    setLookupError(null);
    setRequestFeedback(null);
    setGuideEmailFeedback(null);

    if (!normalized) {
      setLookupError('Please enter your Project ID (for example, VWA-2026-A83F21).');
      return;
    }

    if (!isValidTrackingId(normalized)) {
      setLookupError(
        'That does not match a valid Vincent Web Agency Project ID format (expected VWA-YYYY-XXXXXX).'
      );
      return;
    }

    setSearching(true);
    try {
      const found = await lookupPublicProjectByTrackingId(normalized);
      if (!found) {
        setLookupError(
          `We could not find a project matching "${normalized}". Please double-check the Project ID provided by Vincent Web Agency.`
        );
        setActiveTrackingId(null);
        setProject(null);
        return;
      }

      setProject(found);
      setActiveTrackingId(found.trackingId);
      setTrackingIdInput(found.trackingId);
      resetVerificationState();
      if (syncUrl) {
        setSearchParams({ id: found.trackingId }, { replace: true });
      }
    } catch (err) {
      setLookupError(formatFirebaseError(err));
    } finally {
      setSearching(false);
    }
  };

  // Auto-lookup when arriving via a direct tracking link (?id=VWA-YYYY-XXXXXX)
  useEffect(() => {
    const paramId = searchParams.get('id');
    if (paramId && normalizeTrackingId(paramId) !== activeTrackingId) {
      setTrackingIdInput(paramId);
      void runLookup(paramId, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live subscriptions for public project overview, updates, and public timeline
  // (Edit requests & request history are strictly gated behind email verification API)
  useEffect(() => {
    if (!activeTrackingId) {
      setUpdates([]);
      setRevisionRequests([]);
      setHistory([]);
      return;
    }

    const unsubProject = subscribeToPublicProject(
      activeTrackingId,
      (updated) => {
        if (updated) {
          setProject(updated);
        }
      },
      (err) => {
        console.error('Public project subscription error:', err);
      }
    );

    const unsubUpdates = subscribeToProjectUpdates(
      activeTrackingId,
      setUpdates,
      (err) => console.error('Updates subscription error:', err)
    );

    const unsubHistory = subscribeToProjectPublicHistory(
      activeTrackingId,
      setHistory,
      (err) => console.error('History subscription error:', err)
    );

    return () => {
      unsubProject();
      unsubUpdates();
      unsubHistory();
    };
  }, [activeTrackingId]);

  const loadVerifiedRequests = async (trackingId: string, token: string) => {
    setLoadingRequests(true);
    try {
      const list = await fetchVerifiedRevisionRequests(trackingId, token);
      setRevisionRequests(list);
    } catch (err) {
      const msg = formatFirebaseError(err);
      if (msg.toLowerCase().includes('verification is required')) {
        resetVerificationState();
        setVerificationError('Your verification session expired. Please request a new code.');
      } else {
        setRequestFeedback({ tone: 'error', text: msg });
      }
    } finally {
      setLoadingRequests(false);
    }
  };

  const handleSendVerificationCode = async () => {
    if (!project) return;
    setVerificationError(null);
    setSendingCode(true);
    try {
      const res = await requestProjectVerificationCode(project.trackingId);
      setCodeSent(true);
      setSentEmailMask(res.maskedEmail || project.maskedEmailHint || '');
    } catch (err) {
      setVerificationError(formatFirebaseError(err));
    } finally {
      setSendingCode(false);
    }
  };

  const handleVerifyEmailCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!project) return;
    setVerificationError(null);

    const trimmed = codeInput.trim().replace(/\s+/g, '');
    if (!/^\d{6}$/.test(trimmed)) {
      setVerificationError('Please enter the 6-digit verification code from your email.');
      return;
    }

    setVerifyingCode(true);
    try {
      const res = await verifyProjectEmailCode(project.trackingId, trimmed);
      setVerificationToken(res.token);
      setVerifiedEmailMask(res.maskedEmail || sentEmailMask || project.maskedEmailHint || '');
      setCodeInput('');
      await loadVerifiedRequests(project.trackingId, res.token);
    } catch (err) {
      setVerificationError(formatFirebaseError(err));
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleLookupSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLookup(trackingIdInput, true);
  };

  const handleResetLookup = () => {
    setActiveTrackingId(null);
    setProject(null);
    setLookupError(null);
    setRequestFeedback(null);
    resetVerificationState();
    setTrackingIdInput('');
    setSearchParams({}, { replace: true });
  };

  const handleCopyTrackingId = async () => {
    if (!project) return;
    try {
      await navigator.clipboard.writeText(project.trackingId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Clipboard blocked in sandboxed context; ignore silently
    }
  };

  const handleImageFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRequestFeedback(null);
    setCompressingImg(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setAttachmentUrl(dataUrl);
      setAttachmentName(file.name);
      setAttachmentMode('image');
    } catch (err) {
      setRequestFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not process the selected image.',
      });
    } finally {
      setCompressingImg(false);
      e.target.value = '';
    }
  };

  const handleSendGuideToMyEmail = async () => {
    if (!project) return;
    setSendingGuideEmail(true);
    setGuideEmailFeedback(null);
    try {
      const res = await sendHandoverGuideToClientEmail(project.trackingId);
      setGuideEmailFeedback({
        tone: 'success',
        text: res.maskedEmail
          ? `The guide has been sent to your email address (${res.maskedEmail}).`
          : 'The guide has been sent to your email address.',
      });
    } catch (err) {
      setGuideEmailFeedback({
        tone: 'error',
        text: formatFirebaseError(err),
      });
    } finally {
      setSendingGuideEmail(false);
    }
  };

  const handleDownloadGuidePdf = async () => {
    if (!project) return;
    setDownloadingGuidePdf(true);
    setGuideEmailFeedback(null);
    try {
      await downloadProjectHandoverGuidePdf(
        project.trackingId,
        project.handoverGuide?.fileName
      );
    } catch (err) {
      setGuideEmailFeedback({
        tone: 'error',
        text: formatFirebaseError(err),
      });
    } finally {
      setDownloadingGuidePdf(false);
    }
  };

  const handleSubmitRevision = async (e: FormEvent) => {
    e.preventDefault();
    if (!project) return;
    setRequestFeedback(null);

    if (project.archived || project.status === 'cancelled') {
      setRequestFeedback({
        tone: 'error',
        text: 'This project is currently closed to new edit requests. Please contact Vincent Web Agency directly.',
      });
      return;
    }

    const trimmedTitle = reqTitle.trim();
    const trimmedPage = reqPage.trim();
    const trimmedDesc = reqDescription.trim();

    if (!trimmedTitle || !trimmedPage || !trimmedDesc) {
      setRequestFeedback({
        tone: 'error',
        text: 'Please fill in the request title, affected website page/section, and a description of your requested change.',
      });
      return;
    }

    let safeAttachmentUrl = '';
    let safeAttachmentName = '';
    if (attachmentMode === 'image' && attachmentUrl) {
      if (!isSafeInlineImageDataUrl(attachmentUrl)) {
        setRequestFeedback({
          tone: 'error',
          text: 'Invalid image attachment. Please re-upload a PNG, JPG, or WebP screenshot.',
        });
        return;
      }
      safeAttachmentUrl = attachmentUrl;
      safeAttachmentName = attachmentName || 'Screenshot attachment';
    } else if (attachmentMode === 'link' && attachmentUrl.trim()) {
      const trimmedUrl = attachmentUrl.trim();
      if (!isSafeExternalHttpsUrl(trimmedUrl)) {
        setRequestFeedback({
          tone: 'error',
          text: 'Reference links must start with https://',
        });
        return;
      }
      safeAttachmentUrl = trimmedUrl;
      safeAttachmentName = attachmentName.trim() || 'Reference link';
    }

    if (!verificationToken) {
      setRequestFeedback({
        tone: 'error',
        text: 'Please verify your email address with the 6-digit code before submitting an edit request.',
      });
      return;
    }

    setSubmittingRequest(true);
    try {
      const created = await submitVerifiedRevisionRequest(project.trackingId, verificationToken, {
        title: trimmedTitle,
        description: trimmedDesc,
        affectedSection: trimmedPage,
        attachmentUrl: safeAttachmentUrl,
        attachmentName: safeAttachmentName,
      });

      setRevisionRequests((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
      setReqTitle('');
      setReqPage('');
      setReqDescription('');
      setAttachmentMode('none');
      setAttachmentUrl('');
      setAttachmentName('');
      setRequestFeedback({
        tone: 'success',
        text: 'Your edit request has been submitted! Our team will review it and post a response here.',
      });
    } catch (err) {
      const msg = formatFirebaseError(err);
      if (msg.toLowerCase().includes('verification is required')) {
        resetVerificationState();
        setVerificationError('Your verification session expired. Please request a new code.');
      } else {
        setRequestFeedback({
          tone: 'error',
          text: msg,
        });
      }
    } finally {
      setSubmittingRequest(false);
    }
  };

  const statusStyle = project
    ? PROJECT_STATUS_STYLES[project.status]
    : PROJECT_STATUS_STYLES.pending;
  const requestsClosed = Boolean(project && (project.archived || project.status === 'cancelled'));
  const visibleHistory = verificationToken
    ? history
    : history.filter(
        (item) =>
          item.eventType !== 'Revision Request Submitted' &&
          item.eventType !== 'Revision Request Reviewed'
      );

  return (
    <>
      <PageSeo
        title="Track My Project – Vincent Web Agency"
        description="Track the live progress of your Vincent Web Agency website project using your Project ID. View milestones, agency updates, deliverables, and submit revision requests."
      />

      <div className="max-w-6xl mx-auto pb-16 space-y-8">
        {/* PUBLIC LOOKUP VIEW (or Compact Header When Loaded) */}
        {!project ? (
          <section className="rounded-[2.5rem] bg-blue-950 text-white p-8 md:p-14 lg:p-16 relative overflow-hidden shadow-xl">
            <div className="absolute top-0 right-0 w-72 h-72 bg-blue-800/35 rounded-full -mr-20 -mt-20 blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-60 h-60 bg-orange-500/15 rounded-full -ml-16 -mb-16 blur-3xl pointer-events-none" />

            <div className="relative z-10 max-w-2xl mx-auto text-center">
              <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.22em] text-orange-400 mb-4">
                <FolderSearch size={15} />
                Client Project Tracking
              </span>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-extrabold leading-tight">
                Track Your Project
              </h1>
              <p className="mt-5 text-blue-100 text-base md:text-lg leading-relaxed">
                Want to check the progress of your website? Enter the Project ID provided by Vincent
                Web Agency to view your project&apos;s progress, updates, and request changes.
              </p>

              <form
                onSubmit={handleLookupSubmit}
                className="mt-8 bg-white rounded-3xl p-4 sm:p-5 shadow-2xl text-left"
              >
                <label
                  htmlFor="project-tracking-id-input"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 px-1"
                >
                  Enter Your Project ID
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    id="project-tracking-id-input"
                    type="text"
                    value={trackingIdInput}
                    onChange={(e) => {
                      setTrackingIdInput(e.target.value.toUpperCase());
                      if (lookupError) setLookupError(null);
                    }}
                    placeholder="VWA-2026-A83F21"
                    autoComplete="off"
                    spellCheck={false}
                    className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-base font-mono font-bold tracking-wider text-blue-950 placeholder:text-slate-400 placeholder:font-normal focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-orange-500 hover:bg-orange-600 disabled:opacity-60 px-7 py-3.5 text-sm font-extrabold uppercase tracking-wider text-white shadow-lg shadow-orange-950/20 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
                  >
                    {searching ? (
                      <>
                        <Loader2 size={17} className="animate-spin" />
                        Checking...
                      </>
                    ) : (
                      <>
                        <FolderSearch size={17} />
                        Track Project
                      </>
                    )}
                  </button>
                </div>

                {lookupError && (
                  <div
                    role="alert"
                    className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-start gap-2.5"
                  >
                    <AlertCircle size={17} className="mt-0.5 shrink-0 text-red-600" />
                    <span>{lookupError}</span>
                  </div>
                )}

                <p className="mt-3 px-1 text-xs text-slate-500">
                  No account or password needed — just enter the unique Project ID shared with you
                  when your website project started.
                </p>
              </form>

              <div className="mt-8 text-xs text-blue-200">
                Need help finding your Project ID?{' '}
                <Link to="/contact" className="text-orange-400 font-bold hover:underline">
                  Contact Vincent Web Agency
                </Link>
              </div>
            </div>
          </section>
        ) : (
          /* CLIENT PROJECT PORTAL (5 SECTIONS) */
          <div className="space-y-8">
            {/* Portal Top Utility Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white rounded-3xl border border-slate-200 px-5 py-4 shadow-sm">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleResetLookup}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-blue-950 hover:text-blue-950 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  Track Another Project
                </button>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 font-medium">Project ID:</span>
                  <span className="font-mono font-extrabold text-sm text-blue-950 bg-blue-50 border border-blue-100 px-3 py-1 rounded-lg">
                    {project.trackingId}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyTrackingId}
                    aria-label="Copy Project ID"
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-blue-950 hover:border-blue-950 transition-colors cursor-pointer"
                  >
                    {copiedId ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                  </button>
                </div>
              </div>

              <span className="text-xs font-medium text-slate-500">
                Vincent Web Agency · Client Project Portal
              </span>
            </div>

            {/* SECTION A: PROJECT OVERVIEW */}
            <section
              aria-labelledby="portal-overview-heading"
              className="rounded-[2.25rem] bg-white border border-slate-200 overflow-hidden shadow-sm"
            >
              <div className="bg-blue-950 text-white p-6 md:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-orange-400">
                      {project.category}
                    </span>
                    {project.businessName && (
                      <>
                        <span className="text-blue-400">·</span>
                        <span className="text-xs font-bold text-blue-100">
                          {project.businessName}
                        </span>
                      </>
                    )}
                  </div>
                  <h1
                    id="portal-overview-heading"
                    className="text-2xl md:text-4xl font-display font-extrabold leading-tight"
                  >
                    {project.title}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div
                    className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-bold ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full ${statusStyle.dot}`} />
                    {formatManagedProjectStatus(project.status)}
                  </div>
                  <div className="rounded-2xl bg-white/10 border border-white/15 px-5 py-2.5 text-right">
                    <span className="block text-[10px] font-bold uppercase tracking-widest text-blue-200">
                      Overall Progress
                    </span>
                    <span className="font-mono tabular-nums text-2xl font-extrabold text-orange-400">
                      {project.overallProgress}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Overview Body */}
              <div className="p-6 md:p-8 space-y-6">
                {/* Key Metadata Grid */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4">
                    <span className="text-xs font-semibold text-slate-500 block">
                      Agreed Project Price
                    </span>
                    <span className="mt-1 block font-mono tabular-nums text-xl font-extrabold text-blue-950">
                      {formatCurrency(project.agreedPrice)}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4">
                    <span className="text-xs font-semibold text-slate-500 block">
                      Project Start Date
                    </span>
                    <span className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <Calendar size={14} className="text-blue-700" />
                      {formatDateString(project.startDate)}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4">
                    <span className="text-xs font-semibold text-slate-500 block">
                      Expected Delivery Date
                    </span>
                    <span className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <Calendar size={14} className="text-orange-500" />
                      {project.expectedDeliveryDate
                        ? formatDateString(project.expectedDeliveryDate)
                        : 'To be confirmed'}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4">
                    <span className="text-xs font-semibold text-slate-500 block">
                      Project Category
                    </span>
                    <span className="mt-1 block text-sm font-bold text-slate-900">
                      {project.category}
                    </span>
                  </div>
                </div>

                {/* Project Objective */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                    Project Objective &amp; Agreed Scope
                  </h2>
                  <p className="text-sm md:text-base text-slate-800 leading-relaxed whitespace-pre-line">
                    {project.objective}
                  </p>
                </div>
              </div>
            </section>

            {/* SECTION B: PROJECT PROGRESS (6 MILESTONES) */}
            <section
              aria-labelledby="portal-progress-heading"
              className="rounded-[2.25rem] bg-white border border-slate-200 p-6 md:p-8 shadow-sm space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-orange-600">
                    Stage-by-Stage Roadmap
                  </span>
                  <h2
                    id="portal-progress-heading"
                    className="text-2xl font-display font-extrabold text-blue-950 mt-0.5"
                  >
                    Project Progress
                  </h2>
                </div>
                <div className="text-right">
                  <span className="font-mono tabular-nums text-lg font-extrabold text-blue-950">
                    {project.overallProgress}% Complete
                  </span>
                </div>
              </div>

              {/* Overall Progress Bar */}
              <div
                className="w-full h-3.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200"
                role="progressbar"
                aria-valuenow={project.overallProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Overall project completion progress"
              >
                <div
                  className="h-full bg-gradient-to-r from-blue-950 via-blue-700 to-orange-500 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, project.overallProgress))}%` }}
                />
              </div>

              {/* Visual Milestone Timeline */}
              <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                {ensureDomainMilestone(project.milestones).map((m, idx) => {
                  const isActive = m.status === 'in_progress';
                  const isDone = m.status === 'completed';
                  const isHold = m.status === 'on_hold';
                  return (
                    <li
                      key={m.id}
                      className={`rounded-2xl border p-4 transition-all ${
                        isActive
                          ? 'border-orange-300 bg-orange-50/50 shadow-sm'
                          : isDone
                            ? 'border-emerald-200 bg-emerald-50/40'
                            : isHold
                              ? 'border-amber-200 bg-amber-50/40'
                              : 'border-slate-200 bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {renderMilestoneIcon(m.status)}
                        <div className="min-w-0 flex-1">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Stage {idx + 1}
                          </span>
                          <h3 className="text-sm font-bold text-blue-950 leading-snug mt-0.5">
                            {m.title}
                          </h3>
                          <p
                            className={`text-xs font-bold mt-1.5 ${
                              isDone
                                ? 'text-emerald-700'
                                : isActive
                                  ? 'text-orange-600'
                                  : isHold
                                    ? 'text-amber-700'
                                    : 'text-slate-500'
                            }`}
                          >
                            {formatMilestoneStatus(m.status)}
                          </p>
                          {m.updatedAt && (
                            <p className="text-[11px] text-slate-500 font-mono mt-2">
                              {isDone ? 'Completed' : 'Updated'}: {formatDateString(m.updatedAt.slice(0, 10))}
                            </p>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>

            {/* SECTION C: PROJECT UPDATES & DELIVERABLES */}
            <section
              aria-labelledby="portal-updates-heading"
              className="rounded-[2.25rem] bg-white border border-slate-200 p-6 md:p-8 shadow-sm space-y-6"
            >
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-orange-600">
                  From Vincent Web Agency
                </span>
                <h2
                  id="portal-updates-heading"
                  className="text-2xl font-display font-extrabold text-blue-950 mt-0.5"
                >
                  Project Updates
                </h2>
              </div>

              {/* Deliverables Sub-strip (shown when agency shares preview/final links) */}
              {project.deliverables && project.deliverables.length > 0 && (
                <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-5 space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-blue-950 flex items-center gap-2">
                    <FileCheck2 size={15} className="text-orange-600" />
                    Project Deliverables &amp; Preview Links ({project.deliverables.length})
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {project.deliverables.map((del) => (
                      <div
                        key={del.id}
                        className="rounded-xl bg-white border border-blue-100 p-4 flex flex-col justify-between gap-2"
                      >
                        <div>
                          <p className="text-sm font-bold text-blue-950">{del.title}</p>
                          {del.description && (
                            <p className="text-xs text-slate-600 mt-1">{del.description}</p>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-slate-400 font-mono">
                            {del.uploadedAt ? formatDateString(del.uploadedAt.slice(0, 10)) : '—'}
                          </span>
                          {isSafeExternalHttpsUrl(del.url) && (
                            <a
                              href={del.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 hover:underline"
                            >
                              Open Deliverable
                              <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Agency Updates Feed */}
              {updates.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                  <p className="text-sm font-bold text-slate-700">No updates posted yet</p>
                  <p className="text-xs text-slate-500 mt-1">
                    As our team completes design and development work, progress updates and previews
                    will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {updates.map((upd) => (
                    <article
                      key={upd.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                        <h3 className="text-base font-bold text-blue-950">{upd.title}</h3>
                        <time className="text-xs font-mono text-slate-500">
                          {formatDateTimeTimestamp(upd.createdAt)}
                        </time>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {upd.description}
                      </p>

                      {upd.attachmentUrl && isSafeInlineImageDataUrl(upd.attachmentUrl) && (
                        <div className="pt-2">
                          <img
                            src={upd.attachmentUrl}
                            alt={upd.attachmentName || upd.title}
                            className="rounded-2xl border border-slate-200 max-h-80 w-auto object-contain bg-white"
                            loading="lazy"
                          />
                        </div>
                      )}

                      {upd.attachmentUrl && isSafeExternalHttpsUrl(upd.attachmentUrl) && (
                        <div className="pt-1">
                          <a
                            href={upd.attachmentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs font-bold text-blue-950 hover:border-orange-500 hover:text-orange-600 transition-colors"
                          >
                            <Link2 size={13} />
                            {upd.attachmentName || 'View Attached Preview / Reference'}
                            <ExternalLink size={12} />
                          </a>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* SECTION C2: WEBSITE HANDOVER GUIDE (PDF) */}
            <section
              aria-labelledby="portal-guide-heading"
              className="rounded-[2.25rem] bg-white border border-slate-200 p-6 md:p-8 shadow-sm space-y-6"
            >
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-orange-600">
                  Post-Delivery Documentation
                </span>
                <h2
                  id="portal-guide-heading"
                  className="text-2xl font-display font-extrabold text-blue-950 mt-0.5 flex items-center gap-2"
                >
                  <BookOpen size={22} className="text-orange-600 shrink-0" />
                  Website Handover Guide
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1.5 max-w-2xl leading-relaxed">
                  Everything you need to manage and use your new website—including step-by-step
                  instructions, the tools powering your site, your Project ID, and Vincent Web
                  Agency support details.
                </p>
              </div>

              {guideEmailFeedback && (
                <div
                  role="status"
                  className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm font-semibold flex items-start gap-2.5 ${
                    guideEmailFeedback.tone === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  {guideEmailFeedback.tone === 'success' ? (
                    <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-emerald-600" />
                  ) : (
                    <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-600" />
                  )}
                  <span>{guideEmailFeedback.text}</span>
                </div>
              )}

              {!project.handoverGuide?.fileName ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                  <p className="text-sm font-bold text-slate-700">
                    Handover guide PDF not uploaded yet
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-lg mx-auto">
                    Once your website is ready for delivery, Vincent Web Agency will upload your
                    Website Handover Guide PDF here and email you a copy automatically.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5 md:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-2xl bg-blue-950 text-orange-400 flex items-center justify-center shrink-0">
                        <FileText size={22} />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                          PDF Guide Ready
                        </span>
                        <h3 className="text-base font-bold text-blue-950 truncate mt-0.5">
                          {project.handoverGuide.fileName}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {(project.handoverGuide.fileSizeBytes / 1024).toFixed(0)} KB
                          {project.handoverGuide.updatedAt && (
                            <span>
                              {' '}
                              · Updated{' '}
                              {formatDateString(project.handoverGuide.updatedAt.slice(0, 10))}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        disabled={downloadingGuidePdf}
                        onClick={handleDownloadGuidePdf}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-xs font-bold text-white hover:bg-orange-600 transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {downloadingGuidePdf ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <Download size={15} />
                        )}
                        {downloadingGuidePdf ? 'Preparing PDF...' : 'Download PDF Guide'}
                      </button>

                      <button
                        type="button"
                        disabled={sendingGuideEmail}
                        onClick={handleSendGuideToMyEmail}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-950 px-5 py-3 text-xs font-bold text-white hover:bg-blue-900 transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {sendingGuideEmail ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <Mail size={15} />
                        )}
                        {sendingGuideEmail ? 'Sending Guide...' : 'Send to My Email'}
                      </button>
                    </div>
                  </div>

                  {/* Agency Reference & Support Strip */}
                  <div className="rounded-2xl bg-blue-950 text-white p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold uppercase tracking-widest text-orange-400">
                        Vincent Web Agency Support &amp; Reference
                      </span>
                      <p className="text-xs text-slate-300">
                        Project ID:{' '}
                        <span className="font-mono font-bold text-white">{project.trackingId}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                      <a
                        href="mailto:contact@vincentwebagency.com"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-white transition-colors"
                      >
                        <Mail size={13} className="text-orange-400" />
                        contact@vincentwebagency.com
                      </a>
                      <a
                        href="tel:8623354700"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-white transition-colors"
                      >
                        <Phone size={13} className="text-orange-400" />
                        (862) 335-4700
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* SECTION D: EDIT REQUESTS & REQUEST HISTORY (EMAIL CODE VERIFIED) */}
            <section
              aria-labelledby="portal-requests-heading"
              className="rounded-[2.25rem] bg-white border border-slate-200 p-6 md:p-8 shadow-sm space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-orange-600">
                    Feedback &amp; Revisions
                  </span>
                  <h2
                    id="portal-requests-heading"
                    className="text-2xl font-display font-extrabold text-blue-950 mt-0.5 flex items-center gap-2"
                  >
                    <MessageSquare size={22} className="text-blue-950" />
                    Edit Requests &amp; Request History
                  </h2>
                </div>

                {verificationToken && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800">
                      <ShieldCheck size={14} />
                      Verified{verifiedEmailMask ? ` (${verifiedEmailMask})` : ''}
                    </span>
                    <button
                      type="button"
                      disabled={loadingRequests}
                      onClick={() => loadVerifiedRequests(project.trackingId, verificationToken)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-950 hover:text-blue-950 cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw size={13} className={loadingRequests ? 'animate-spin' : ''} />
                      Refresh
                    </button>
                    <button
                      type="button"
                      onClick={resetVerificationState}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-red-300 hover:text-red-700 cursor-pointer"
                    >
                      <Lock size={13} />
                      Lock
                    </button>
                  </div>
                )}
              </div>

              {!verificationToken ? (
                /* EMAIL VERIFICATION GATE */
                <div className="rounded-3xl border border-blue-100 bg-gradient-to-br from-slate-50 via-white to-blue-50/60 p-6 md:p-8 space-y-5">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-blue-950 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <Mail size={22} />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-lg font-display font-extrabold text-blue-950">
                        Verify Your Project Email Address
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                        To submit an edit request or view your edit request history, we need to
                        confirm you are the project owner by sending a 6-digit verification code to
                        the email address associated with this project
                        {project.maskedEmailHint ? (
                          <>
                            {' '}
                            (
                            <span className="font-mono font-bold text-blue-950">
                              {project.maskedEmailHint}
                            </span>
                            )
                          </>
                        ) : null}
                        .
                      </p>
                    </div>
                  </div>

                  {codeSent && (
                    <div
                      role="status"
                      className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-950 flex items-start gap-3"
                    >
                      <CheckCircle2 size={18} className="text-emerald-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="font-bold">
                          We sent a code to your email address (
                          <span className="font-mono uppercase">
                            {sentEmailMask || project.maskedEmailHint || 'associated with this project'}
                          </span>
                          ).
                        </p>
                        <p className="text-xs text-emerald-800 mt-1">
                          Enter the 6-digit code from your inbox below to unlock edit requests and
                          your request history. The code expires in 10 minutes.
                        </p>
                      </div>
                    </div>
                  )}

                  {verificationError && (
                    <div
                      role="alert"
                      className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-start gap-2.5"
                    >
                      <AlertCircle size={17} className="mt-0.5 shrink-0 text-red-600" />
                      <span>{verificationError}</span>
                    </div>
                  )}

                  {!codeSent ? (
                    <div className="pt-1">
                      <button
                        type="button"
                        disabled={sendingCode}
                        onClick={handleSendVerificationCode}
                        className="inline-flex items-center gap-2 rounded-2xl bg-orange-500 hover:bg-orange-600 disabled:opacity-60 px-6 py-3.5 text-sm font-extrabold text-white shadow-sm transition-colors cursor-pointer"
                      >
                        {sendingCode ? (
                          <>
                            <Loader2 size={16} className="animate-spin" />
                            Sending Verification Code...
                          </>
                        ) : (
                          <>
                            <Mail size={16} />
                            Send Verification Code
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleVerifyEmailCode}
                      className="flex flex-col sm:flex-row sm:items-end gap-3 pt-1"
                    >
                      <div className="flex-1 max-w-xs">
                        <label
                          htmlFor="email-otp-input"
                          className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                        >
                          6-Digit Verification Code
                        </label>
                        <div className="relative">
                          <KeyRound
                            size={16}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                          />
                          <input
                            id="email-otp-input"
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            required
                            value={codeInput}
                            onChange={(e) =>
                              setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                            }
                            placeholder="123456"
                            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-3 text-lg font-mono font-bold tracking-[0.3em] text-blue-950 placeholder:text-slate-300 placeholder:tracking-normal focus:border-blue-950 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="submit"
                          disabled={verifyingCode || codeInput.length !== 6}
                          className="inline-flex items-center gap-2 rounded-xl bg-blue-950 hover:bg-blue-900 disabled:opacity-50 px-6 py-3 text-sm font-bold text-white transition-colors cursor-pointer"
                        >
                          {verifyingCode ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <ShieldCheck size={16} />
                          )}
                          Verify &amp; Unlock
                        </button>
                        <button
                          type="button"
                          disabled={sendingCode}
                          onClick={handleSendVerificationCode}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-700 hover:border-blue-950 hover:text-blue-950 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          {sendingCode ? <Loader2 size={14} className="animate-spin" /> : null}
                          Resend Code
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ) : (
                <>
                  {/* Scope / Additional Payment Notice */}
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-950">
                    <AlertTriangle size={18} className="text-amber-600 mt-0.5 shrink-0" />
                    <p className="leading-relaxed">
                      <strong>Revision Scope Notice:</strong> Reasonable edits within your agreed
                      project scope are reviewed directly by our team. Requests that fall outside
                      the original agreed scope (such as new pages, major redesigns, or additional
                      custom functionality) may require additional payment and written approval
                      before work begins.
                    </p>
                  </div>

                  {/* Submit Edit Request Form */}
                  {requestsClosed ? (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600 flex items-start gap-3">
                      <Info size={18} className="text-slate-500 mt-0.5 shrink-0" />
                      <p>
                        New edit requests are currently closed because this project is{' '}
                        <strong>{project.archived ? 'archived' : 'cancelled'}</strong>. Please
                        contact Vincent Web Agency if you would like to reopen or start a new
                        request.
                      </p>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSubmitRevision}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 md:p-6 space-y-4"
                    >
                  <h3 className="text-base font-bold text-blue-950">Submit a New Edit Request</h3>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="rev-title-input"
                        className="block text-xs font-bold text-slate-700 mb-1.5"
                      >
                        Request Title <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="rev-title-input"
                        type="text"
                        required
                        maxLength={140}
                        value={reqTitle}
                        onChange={(e) => setReqTitle(e.target.value)}
                        placeholder="e.g. Update phone number in hero banner"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="rev-page-input"
                        className="block text-xs font-bold text-slate-700 mb-1.5"
                      >
                        Affected Website Page or Section <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="rev-page-input"
                        type="text"
                        required
                        maxLength={140}
                        value={reqPage}
                        onChange={(e) => setReqPage(e.target.value)}
                        placeholder="e.g. Homepage Header, Services Section, Contact Form"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="rev-desc-input"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      Description of Requested Change <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      id="rev-desc-input"
                      required
                      rows={4}
                      maxLength={3500}
                      value={reqDescription}
                      onChange={(e) => setReqDescription(e.target.value)}
                      placeholder="Describe clearly what you would like changed, updated, or adjusted..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:outline-none"
                    />
                  </div>

                  {/* Optional Screenshot or Reference Attachment */}
                  <div className="space-y-2.5">
                    <span className="block text-xs font-bold text-slate-700">
                      Optional Screenshot or Reference Link
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-blue-950 hover:text-blue-950 transition-colors cursor-pointer">
                        {compressingImg ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Upload size={14} />
                        )}
                        Upload Screenshot
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleImageFileSelect}
                          className="sr-only"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAttachmentMode(attachmentMode === 'link' ? 'none' : 'link');
                          setAttachmentUrl('');
                          setAttachmentName('');
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                          attachmentMode === 'link'
                            ? 'border-blue-950 bg-blue-950 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-blue-950 hover:text-blue-950'
                        }`}
                      >
                        <Link2 size={14} />
                        Add Reference Link
                      </button>
                      {(attachmentMode !== 'none' || attachmentUrl) && (
                        <button
                          type="button"
                          onClick={() => {
                            setAttachmentMode('none');
                            setAttachmentUrl('');
                            setAttachmentName('');
                          }}
                          className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <X size={13} />
                          Remove
                        </button>
                      )}
                    </div>

                    {attachmentMode === 'image' && attachmentUrl && isSafeInlineImageDataUrl(attachmentUrl) && (
                      <div className="rounded-xl border border-slate-200 bg-white p-3 flex items-center gap-3">
                        <img
                          src={attachmentUrl}
                          alt="Screenshot preview"
                          className="h-16 w-24 object-cover rounded-lg border border-slate-200"
                        />
                        <div className="text-xs text-slate-600">
                          <p className="font-bold text-slate-900 flex items-center gap-1">
                            <ImageIcon size={13} className="text-emerald-600" />
                            {attachmentName || 'Screenshot attached'}
                          </p>
                          <p className="text-slate-500 mt-0.5">Optimized and ready to send</p>
                        </div>
                      </div>
                    )}

                    {attachmentMode === 'link' && (
                      <div className="grid sm:grid-cols-2 gap-3">
                        <input
                          type="url"
                          value={attachmentUrl}
                          onChange={(e) => setAttachmentUrl(e.target.value)}
                          placeholder="https://example.com/reference"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:outline-none"
                        />
                        <input
                          type="text"
                          maxLength={120}
                          value={attachmentName}
                          onChange={(e) => setAttachmentName(e.target.value)}
                          placeholder="Label (optional, e.g. Design reference)"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {requestFeedback && (
                    <div
                      role="status"
                      className={`rounded-xl border px-4 py-3 text-sm font-medium flex items-start gap-2.5 ${
                        requestFeedback.tone === 'success'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-red-200 bg-red-50 text-red-800'
                      }`}
                    >
                      {requestFeedback.tone === 'success' ? (
                        <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-600" />
                      ) : (
                        <AlertCircle size={17} className="mt-0.5 shrink-0 text-red-600" />
                      )}
                      <span>{requestFeedback.text}</span>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingRequest || compressingImg}
                      className="inline-flex items-center gap-2 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-60 px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors cursor-pointer"
                    >
                      {submittingRequest ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Send size={15} />
                      )}
                      Submit Edit Request
                    </button>
                  </div>
                </form>
              )}

              {/* Existing Submitted Edit Requests List */}
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
                  Submitted Edit Requests ({revisionRequests.length})
                </h3>

                {revisionRequests.length === 0 ? (
                  <p className="text-sm text-slate-500 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                    No edit requests have been submitted for this project yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {revisionRequests.map((req) => (
                      <div
                        key={req.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                          <div>
                            <h4 className="text-base font-bold text-blue-950">{req.title}</h4>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Affected Page / Section:{' '}
                              <strong className="text-slate-700">{req.affectedSection}</strong>
                            </p>
                          </div>
                          <span
                            className={`inline-flex items-center self-start rounded-xl border px-3 py-1 text-xs font-bold whitespace-nowrap ${
                              REVISION_STATUS_STYLES[req.status]
                            }`}
                          >
                            {formatRevisionStatus(req.status)}
                          </span>
                        </div>

                        <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                          {req.description}
                        </p>

                        {req.attachmentUrl && isSafeInlineImageDataUrl(req.attachmentUrl) && (
                          <div className="pt-1">
                            <img
                              src={req.attachmentUrl}
                              alt={req.attachmentName || req.title}
                              className="rounded-xl border border-slate-200 max-h-60 w-auto object-contain bg-slate-50"
                              loading="lazy"
                            />
                          </div>
                        )}

                        {req.attachmentUrl && isSafeExternalHttpsUrl(req.attachmentUrl) && (
                          <div>
                            <a
                              href={req.attachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:underline"
                            >
                              <Link2 size={13} />
                              {req.attachmentName || 'Reference Attachment'}
                              <ExternalLink size={12} />
                            </a>
                          </div>
                        )}

                        {req.adminResponse && (
                          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-sm text-blue-950">
                            <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700 mb-1">
                              Response from Vincent Web Agency
                            </p>
                            <p className="leading-relaxed whitespace-pre-line">
                              {req.adminResponse}
                            </p>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-500 pt-1 border-t border-slate-100">
                          <span>Submitted: {formatDateTimeTimestamp(req.createdAt)}</span>
                          {req.completedAt && (
                            <span className="text-emerald-700 font-semibold">
                              Completed: {formatDateTimeTimestamp(req.completedAt)}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
                </>
              )}
            </section>

            {/* SECTION E: PROJECT HISTORY */}
            <section
              aria-labelledby="portal-history-heading"
              className="rounded-[2.25rem] bg-white border border-slate-200 p-6 md:p-8 shadow-sm space-y-5"
            >
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-orange-600">
                  Activity Log
                </span>
                <h2
                  id="portal-history-heading"
                  className="text-2xl font-display font-extrabold text-blue-950 mt-0.5 flex items-center gap-2"
                >
                  <History size={22} className="text-blue-950" />
                  Project History
                </h2>
              </div>

              {visibleHistory.length === 0 ? (
                <p className="text-sm text-slate-500">No activity recorded yet.</p>
              ) : (
                <ol className="relative border-l-2 border-slate-200 ml-3 space-y-5">
                  {visibleHistory.map((item) => (
                    <li key={item.id} className="pl-6 relative">
                      <span className="w-3 h-3 rounded-full bg-blue-950 ring-4 ring-white absolute -left-[7px] top-1.5" />
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                        <p className="text-sm font-bold text-blue-950">{item.eventType}</p>
                        <time className="text-xs font-mono text-slate-500">
                          {formatDateTimeTimestamp(item.createdAt)}
                        </time>
                      </div>
                      {item.summary && (
                        <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                          {item.summary}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  );
}

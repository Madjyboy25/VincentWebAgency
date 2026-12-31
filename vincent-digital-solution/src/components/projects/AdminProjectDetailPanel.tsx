import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  History,
  Image as ImageIcon,
  Link2,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Milestone,
  Save,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { auth } from '../../firebase/config';
import {
  addProjectDeliverable,
  downloadProjectHandoverGuidePdf,
  fetchReferralsByReferrer,
  publishProjectUpdate,
  removeProjectDeliverable,
  reviewRevisionRequest,
  sendHandoverGuideAsAdmin,
  setProjectArchived,
  subscribeToProjectAdminHistory,
  subscribeToProjectPublicHistory,
  subscribeToProjectRevisionRequests,
  subscribeToProjectUpdates,
  updatePrivateAdminNotes,
  updateProjectDetails,
  updateProjectMilestones,
  uploadProjectHandoverGuidePdf,
} from '../../services/projectService';
import { verifyReferralCode } from '../../services/referralService';
import type {
  ManagedProjectStatus,
  MilestoneStatus,
  ProjectAdminHistoryItem,
  ProjectCategory,
  ProjectMilestone,
  ProjectPublicHistoryItem,
  ProjectRecord,
  ProjectRevisionRequest,
  ProjectUpdateItem,
  RevisionRequestStatus,
} from '../../types/project';
import type { ReferralRecord } from '../../types/referral';
import {
  compressImageFileToDataUrl,
  computeMilestoneProgress,
  ensureDomainMilestone,
  formatDateString,
  formatDateTimeTimestamp,
  formatManagedProjectStatus,
  formatMilestoneStatus,
  formatRevisionStatus,
  isSafeExternalHttpsUrl,
  isSafeInlineImageDataUrl,
  MILESTONE_STATUSES,
  PROJECT_CATEGORIES,
  PROJECT_STATUSES,
  REVISION_STATUSES,
} from '../../utils/projectUtils';
import {
  formatCurrency,
  formatFirebaseError,
  parseProjectPriceInput,
} from '../../utils/referralUtils';

export type ProjectDetailTab =
  | 'overview'
  | 'milestones'
  | 'updates'
  | 'guide'
  | 'requests'
  | 'history'
  | 'notes';

interface AdminProjectDetailPanelProps {
  project: ProjectRecord;
  initialTab?: ProjectDetailTab;
  adminUid: string;
  adminEmail: string;
  onBack: () => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export default function AdminProjectDetailPanel({
  project,
  initialTab = 'overview',
  adminUid,
  adminEmail,
  onBack,
  onNotify,
}: AdminProjectDetailPanelProps) {
  const [activeTab, setActiveTab] = useState<ProjectDetailTab>(initialTab);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Subscriptions
  const [updates, setUpdates] = useState<ProjectUpdateItem[]>([]);
  const [requests, setRequests] = useState<ProjectRevisionRequest[]>([]);
  const [publicHistory, setPublicHistory] = useState<ProjectPublicHistoryItem[]>([]);
  const [adminHistory, setAdminHistory] = useState<ProjectAdminHistoryItem[]>([]);

  // Overview Edit State
  const [businessName, setBusinessName] = useState(project.businessName);
  const [clientName, setClientName] = useState(project.clientName);
  const [clientEmail, setClientEmail] = useState(project.clientEmail);
  const [clientPhone, setClientPhone] = useState(project.clientPhone);
  const [title, setTitle] = useState(project.title);
  const [category, setCategory] = useState<ProjectCategory>(project.category);
  const [objective, setObjective] = useState(project.objective);
  const [priceInput, setPriceInput] = useState(String(project.agreedPrice));
  const [startDate, setStartDate] = useState(project.startDate);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(
    project.expectedDeliveryDate || ''
  );
  const [status, setStatus] = useState<ManagedProjectStatus>(project.status);
  const [referralCode, setReferralCode] = useState(project.referralCode || '');
  const [referralId, setReferralId] = useState(project.referralId || '');
  const [referrerId, setReferrerId] = useState(project.referrerId || '');
  const [referrerName, setReferrerName] = useState(project.referrerName || '');
  const [referrerReferrals, setReferrerReferrals] = useState<ReferralRecord[]>([]);
  const [verifyingRef, setVerifyingRef] = useState(false);
  const [savingOverview, setSavingOverview] = useState(false);

  // Confirmation modal for status transitions (completed / cancelled / archive)
  const [confirmAction, setConfirmAction] = useState<
    null | 'save_completed' | 'save_cancelled' | 'archive' | 'unarchive'
  >(null);

  // Milestones State
  const [milestones, setMilestones] = useState<ProjectMilestone[]>(() =>
    ensureDomainMilestone(project.milestones || [])
  );
  const [progressValue, setProgressValue] = useState<number>(project.overallProgress || 0);
  const [savingMilestones, setSavingMilestones] = useState(false);

  // Update Composer State
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateDescription, setUpdateDescription] = useState('');
  const [updateAttachmentUrl, setUpdateAttachmentUrl] = useState('');
  const [updateAttachmentName, setUpdateAttachmentName] = useState('');
  const [postingUpdate, setPostingUpdate] = useState(false);

  // Deliverable Composer State
  const [delTitle, setDelTitle] = useState('');
  const [delDescription, setDelDescription] = useState('');
  const [delUrl, setDelUrl] = useState('');
  const [addingDeliverable, setAddingDeliverable] = useState(false);

  // Revision Request Review Modal
  const [reviewTarget, setReviewTarget] = useState<ProjectRevisionRequest | null>(null);
  const [reviewStatus, setReviewStatus] = useState<RevisionRequestStatus>('under_review');
  const [reviewResponse, setReviewResponse] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  // Private Admin Notes State
  const [privateNotes, setPrivateNotes] = useState(project.privateAdminNotes || '');
  const [savingNotes, setSavingNotes] = useState(false);

  // Website Handover Guide PDF State
  const [selectedGuidePdf, setSelectedGuidePdf] = useState<File | null>(null);
  const [uploadingGuidePdf, setUploadingGuidePdf] = useState(false);
  const [resendingGuide, setResendingGuide] = useState(false);
  const [downloadingGuide, setDownloadingGuide] = useState(false);

  // Sync form state when switching to a different project
  useEffect(() => {
    setBusinessName(project.businessName);
    setClientName(project.clientName);
    setClientEmail(project.clientEmail);
    setClientPhone(project.clientPhone);
    setTitle(project.title);
    setCategory(project.category);
    setObjective(project.objective);
    setPriceInput(String(project.agreedPrice));
    setStartDate(project.startDate);
    setExpectedDeliveryDate(project.expectedDeliveryDate || '');
    setStatus(project.status);
    setReferralCode(project.referralCode || '');
    setReferralId(project.referralId || '');
    setReferrerId(project.referrerId || '');
    setReferrerName(project.referrerName || '');
    setMilestones(ensureDomainMilestone(project.milestones || []));
    setProgressValue(project.overallProgress || 0);
    setPrivateNotes(project.privateAdminNotes || '');
    setSelectedGuidePdf(null);
  }, [project.id]);

  useEffect(() => {
    setStatus(project.status);
    setProgressValue(project.overallProgress || 0);
  }, [project.status, project.overallProgress]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, project.id]);

  useEffect(() => {
    if (!project.trackingId || !project.id) return;
    const unsubUpdates = subscribeToProjectUpdates(
      project.trackingId,
      setUpdates,
      (err) => onNotify('error', formatFirebaseError(err))
    );
    const unsubReqs = subscribeToProjectRevisionRequests(
      project.trackingId,
      setRequests,
      (err) => onNotify('error', formatFirebaseError(err))
    );
    const unsubPubHist = subscribeToProjectPublicHistory(
      project.trackingId,
      setPublicHistory,
      (err) => onNotify('error', formatFirebaseError(err))
    );
    const unsubAdminHist = subscribeToProjectAdminHistory(
      project.id,
      setAdminHistory,
      (err) => onNotify('error', formatFirebaseError(err))
    );

    return () => {
      unsubUpdates();
      unsubReqs();
      unsubPubHist();
      unsubAdminHist();
    };
  }, [project.id, project.trackingId, onNotify]);

  useEffect(() => {
    if (project.referrerId) {
      fetchReferralsByReferrer(project.referrerId)
        .then(setReferrerReferrals)
        .catch(() => {});
    }
  }, [project.referrerId]);

  const copyToClipboard = async (text: string, type: 'id' | 'link') => {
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
      if (type === 'id') {
        setCopiedId(true);
        window.setTimeout(() => setCopiedId(false), 2000);
        onNotify('success', 'Project ID copied.');
      } else {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2000);
        onNotify('success', 'Client tracking link copied.');
      }
    } catch {
      onNotify('error', 'Could not copy to clipboard.');
    }
  };

  const handleVerifyRefCode = async () => {
    const trimmed = referralCode.trim();
    if (!trimmed) {
      setReferrerId('');
      setReferrerName('');
      setReferralId('');
      setReferrerReferrals([]);
      return;
    }
    setVerifyingRef(true);
    try {
      const res = await verifyReferralCode(trimmed);
      if (res.valid && res.referrer) {
        setReferralCode(res.code);
        setReferrerId(res.referrer.uid);
        setReferrerName(res.referrer.fullName);
        const list = await fetchReferralsByReferrer(res.referrer.uid);
        setReferrerReferrals(list);
        onNotify('success', `Verified referrer: ${res.referrer.fullName}.`);
      } else {
        onNotify('error', res.error || 'Referral code not found.');
      }
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setVerifyingRef(false);
    }
  };

  const executeSaveOverview = async () => {
    const parsedPrice = parseProjectPriceInput(priceInput);
    if (!parsedPrice) {
      onNotify('error', 'Please enter a valid positive Agreed Project Price.');
      return;
    }

    setSavingOverview(true);
    try {
      const { syncedReferralCompleted } = await updateProjectDetails(
        adminUid,
        adminEmail,
        project.id,
        {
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
          referralCode,
          referralId,
          referrerId,
          referrerName,
        }
      );

      if (syncedReferralCompleted) {
        onNotify(
          'success',
          'Project saved & linked referral marked Project Completed (commission remains Pending manual approval).'
        );
      } else {
        onNotify('success', 'Project details updated.');
      }
      setConfirmAction(null);
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setSavingOverview(false);
    }
  };

  const handleOverviewSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (status === 'completed' && project.status !== 'completed') {
      setConfirmAction('save_completed');
      return;
    }
    if (status === 'cancelled' && project.status !== 'cancelled') {
      setConfirmAction('save_cancelled');
      return;
    }
    void executeSaveOverview();
  };

  const handleMilestoneChange = (milestoneId: string, nextStatus: MilestoneStatus) => {
    setMilestones((prev) => {
      const updated = prev.map((m) => (m.id === milestoneId ? { ...m, status: nextStatus } : m));
      setProgressValue(computeMilestoneProgress(updated));
      return updated;
    });
  };

  const allMilestonesComplete =
    milestones.length > 0 && milestones.every((m) => m.status === 'completed');

  const handleSaveMilestones = async () => {
    setSavingMilestones(true);
    try {
      const { autoCompleted, syncedReferralCompleted } = await updateProjectMilestones(
        adminUid,
        adminEmail,
        project.id,
        milestones,
        progressValue
      );
      if (autoCompleted) {
        setStatus('completed');
        if (syncedReferralCompleted) {
          onNotify(
            'success',
            'All milestones reached 100%! Project automatically marked Completed & linked referral updated (commission remains Pending manual approval).'
          );
        } else {
          onNotify(
            'success',
            'All milestones reached 100%! Project automatically marked Completed.'
          );
        }
      } else {
        onNotify('success', 'Project milestones and progress saved.');
      }
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setSavingMilestones(false);
    }
  };

  const handleImageUploadForUpdate = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setUpdateAttachmentUrl(dataUrl);
      setUpdateAttachmentName(file.name);
      onNotify('info', `Screenshot "${file.name}" ready to attach.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      e.target.value = '';
    }
  };

  const handlePostUpdate = async (e: FormEvent) => {
    e.preventDefault();
    setPostingUpdate(true);
    try {
      await publishProjectUpdate(adminUid, adminEmail, project.id, project.trackingId, {
        title: updateTitle,
        description: updateDescription,
        attachmentUrl: updateAttachmentUrl,
        attachmentName: updateAttachmentName,
      });
      setUpdateTitle('');
      setUpdateDescription('');
      setUpdateAttachmentUrl('');
      setUpdateAttachmentName('');
      onNotify('success', 'Progress update published to client portal.');
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setPostingUpdate(false);
    }
  };

  const handleDeliverableImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setDelUrl(dataUrl);
      if (!delTitle.trim()) {
        setDelTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      onNotify('info', `Image deliverable "${file.name}" prepared.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddDeliverable = async (e: FormEvent) => {
    e.preventDefault();
    setAddingDeliverable(true);
    try {
      await addProjectDeliverable(adminUid, adminEmail, project.id, {
        title: delTitle,
        description: delDescription,
        url: delUrl,
      });
      setDelTitle('');
      setDelDescription('');
      setDelUrl('');
      onNotify('success', 'Deliverable shared on client portal.');
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setAddingDeliverable(false);
    }
  };

  const handleRemoveDeliverable = async (deliverableId: string) => {
    try {
      await removeProjectDeliverable(adminUid, adminEmail, project.id, deliverableId);
      onNotify('info', 'Deliverable removed.');
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    }
  };

  const handleSaveReview = async () => {
    if (!reviewTarget) return;
    setSavingReview(true);
    try {
      await reviewRevisionRequest(
        adminUid,
        adminEmail,
        project.id,
        project.trackingId,
        reviewTarget.id,
        {
          status: reviewStatus,
          adminResponse: reviewResponse,
          requestTitle: reviewTarget.title,
          previousStatus: reviewTarget.status,
        }
      );
      setReviewTarget(null);
      onNotify('success', 'Revision request updated and client notified in portal.');
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setSavingReview(false);
    }
  };

  const handleSavePrivateNotes = async () => {
    setSavingNotes(true);
    try {
      await updatePrivateAdminNotes(adminUid, adminEmail, project.id, privateNotes);
      onNotify('success', 'Private admin notes saved (admin-only).');
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setSavingNotes(false);
    }
  };

  const handleSelectGuidePdf = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      onNotify('error', 'Please select a valid PDF file (.pdf).');
      e.target.value = '';
      return;
    }
    if (file.size > 3.5 * 1024 * 1024) {
      onNotify('error', 'PDF file must be 3.5 MB or smaller.');
      e.target.value = '';
      return;
    }
    setSelectedGuidePdf(file);
    e.target.value = '';
  };

  const handleUploadAndEmailGuidePdf = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedGuidePdf) {
      onNotify('error', 'Please choose a PDF file to upload first.');
      return;
    }
    setUploadingGuidePdf(true);
    try {
      const { trackingId, fileName } = await uploadProjectHandoverGuidePdf(
        adminUid,
        adminEmail,
        project.id,
        selectedGuidePdf
      );
      setSelectedGuidePdf(null);

      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        onNotify(
          'info',
          `PDF "${fileName}" uploaded to the portal. Sign in again to email it to the client.`
        );
        return;
      }

      try {
        const res = await sendHandoverGuideAsAdmin(trackingId, idToken);
        onNotify(
          'success',
          `PDF "${fileName}" uploaded & emailed to the project owner (${res.maskedEmail}).`
        );
      } catch (mailErr) {
        onNotify(
          'info',
          `PDF "${fileName}" uploaded to the portal, but the email could not be sent right now: ${formatFirebaseError(mailErr)}`
        );
      }
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setUploadingGuidePdf(false);
    }
  };

  const handleResendGuideEmail = async () => {
    setResendingGuide(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        onNotify('error', 'Your admin session expired. Please refresh and try again.');
        return;
      }
      const res = await sendHandoverGuideAsAdmin(project.trackingId, idToken);
      onNotify(
        'success',
        `Website Handover Guide PDF resent to the project owner (${res.maskedEmail}).`
      );
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setResendingGuide(false);
    }
  };

  const handleDownloadGuidePdf = async () => {
    setDownloadingGuide(true);
    try {
      await downloadProjectHandoverGuidePdf(
        project.trackingId,
        project.handoverGuide?.fileName
      );
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setDownloadingGuide(false);
    }
  };

  const handleConfirmArchiveToggle = async (archived: boolean) => {
    setSavingOverview(true);
    try {
      await setProjectArchived(adminUid, adminEmail, project.id, archived);
      setConfirmAction(null);
      onNotify('info', archived ? 'Project archived.' : 'Project restored to active list.');
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setSavingOverview(false);
    }
  };

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/track-project?id=${encodeURIComponent(project.trackingId)}`
      : `/track-project?id=${encodeURIComponent(project.trackingId)}`;

  const openRequestsCount = requests.filter(
    (r) => r.status === 'submitted' || r.status === 'under_review'
  ).length;

  return (
    <div className="space-y-6">
      {/* Top Project Context Header */}
      <div className="bg-white rounded-[2rem] border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-950 mb-2 cursor-pointer"
            >
              <ArrowLeft size={14} />
              Back to Projects List
            </button>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-2xl font-display font-extrabold text-blue-950">
                {project.title}
              </h2>
              {project.archived && (
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                  Archived
                </span>
              )}
            </div>
            <p className="text-sm text-slate-600 mt-1">
              {project.businessName ? `${project.businessName} · ` : ''}
              {project.clientName} ·{' '}
              <span className="font-mono font-bold text-blue-950">
                {formatCurrency(project.agreedPrice)}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-xl bg-blue-950 text-white px-4 py-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-orange-300">
                ID
              </span>
              <span className="font-mono text-sm font-extrabold tracking-wider">
                {project.trackingId}
              </span>
              <button
                type="button"
                onClick={() => copyToClipboard(project.trackingId, 'id')}
                aria-label="Copy Project ID"
                className="text-blue-200 hover:text-white cursor-pointer"
              >
                {copiedId ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => copyToClipboard(shareUrl, 'link')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-blue-950 hover:border-blue-950 cursor-pointer"
            >
              {copiedLink ? <Check size={14} className="text-emerald-600" /> : <Link2 size={14} />}
              {copiedLink ? 'Copied Link' : 'Share Link'}
            </button>

            <button
              type="button"
              onClick={() => setConfirmAction(project.archived ? 'unarchive' : 'archive')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:border-amber-400 hover:text-amber-800 cursor-pointer"
            >
              {project.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
              {project.archived ? 'Restore' : 'Archive'}
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
          {(
            [
              ['overview', 'Overview & Edit', FileCheck2],
              ['milestones', `Milestones (${project.overallProgress}%)`, Milestone],
              ['updates', `Updates & Deliverables (${updates.length})`, Upload],
              [
                'guide',
                project.handoverGuide ? 'Handover Guide ✓' : 'Handover Guide',
                BookOpen,
              ],
              [
                'requests',
                `Edit Requests (${requests.length}${openRequestsCount ? ` · ${openRequestsCount} open` : ''})`,
                MessageSquare,
              ],
              ['history', 'History', History],
              ['notes', 'Private Admin Notes', Lock],
            ] as [ProjectDetailTab, string, typeof FileCheck2][]
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === key
                  ? 'bg-white text-blue-950 shadow-sm'
                  : 'text-slate-600 hover:text-blue-950'
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab: Overview & Edit */}
      {activeTab === 'overview' && (
        <form
          onSubmit={handleOverviewSubmit}
          className="bg-white rounded-[2rem] border border-slate-200 p-6 md:p-8 shadow-sm space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-lg font-display font-bold text-blue-950">
                Project &amp; Client Details
              </h3>
              <p className="text-xs text-slate-500">
                Project Tracking ID (<span className="font-mono">{project.trackingId}</span>) is
                permanent and cannot be modified.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingOverview}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-orange-600 disabled:opacity-50 cursor-pointer"
            >
              {savingOverview ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Changes
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Business Name (optional)
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Client Full Name *
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Client Email (Private) *
              </label>
              <input
                type="email"
                required
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Client Phone (Private) *
              </label>
              <input
                type="tel"
                required
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              >
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project Objective (Client-Visible) *
              </label>
              <textarea
                rows={4}
                required
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Agreed Project Price (USD) *
              </label>
              <input
                type="number"
                min="1"
                max="1000000"
                step="0.01"
                required
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-bold text-blue-950 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project Status *
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ManagedProjectStatus)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {formatManagedProjectStatus(s)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project Start Date *
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Expected Delivery Date
              </label>
              <input
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Referral Association (Private) */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-950">
              Referral Program Association (Private Admin Link)
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value)}
                  placeholder="Optional referral code"
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono text-xs uppercase text-slate-900 focus:border-blue-950 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={verifyingRef}
                  onClick={handleVerifyRefCode}
                  className="rounded-xl bg-blue-950 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-900 cursor-pointer whitespace-nowrap"
                >
                  {verifyingRef ? 'Checking...' : 'Verify'}
                </button>
              </div>

              {referrerId ? (
                <select
                  value={referralId}
                  onChange={(e) => setReferralId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-blue-950 focus:outline-none"
                >
                  <option value="">Referrer: {referrerName} (no referral record linked)</option>
                  {referrerReferrals.map((ref) => (
                    <option key={ref.id} value={ref.id}>
                      {ref.referredBusinessName} · {ref.status}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-xs text-slate-500 self-center">
                  No referral associated with this project.
                </p>
              )}
            </div>
          </div>
        </form>
      )}

      {/* Tab: Milestones & Overall Progress */}
      {activeTab === 'milestones' && (
        <div className="bg-white rounded-[2rem] border border-slate-200 p-6 md:p-8 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-lg font-display font-bold text-blue-950">
                Milestones &amp; Overall Progress
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Clients view this live timeline on their Track My Project portal.
              </p>
            </div>
            <button
              type="button"
              disabled={savingMilestones}
              onClick={handleSaveMilestones}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-orange-600 disabled:opacity-50 cursor-pointer"
            >
              {savingMilestones ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Save size={14} />
              )}
              Save Milestones &amp; Progress
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-blue-950">Overall Progress Percentage</span>
              <span className="font-mono text-base font-extrabold text-orange-600">
                {progressValue}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={progressValue}
              onChange={(e) => setProgressValue(Number(e.target.value))}
              className="w-full accent-orange-500 cursor-pointer"
            />
            <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-orange-500 rounded-full transition-all duration-300"
                style={{ width: `${progressValue}%` }}
              />
            </div>
            {allMilestonesComplete &&
              progressValue === 100 &&
              project.status !== 'completed' &&
              project.status !== 'cancelled' && (
                <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                  All milestones are 100% complete. Clicking Save will automatically mark this
                  project as Completed (you can still change the status manually anytime in the
                  Overview tab).
                </p>
              )}
          </div>

          <div className="space-y-3">
            {milestones.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-xl bg-blue-950 text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    {String(m.order).padStart(2, '0')}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-blue-950">{m.title}</p>
                    <p className="text-xs text-slate-500">
                      Current: {formatMilestoneStatus(m.status)}
                    </p>
                  </div>
                </div>

                <select
                  aria-label={`Status for ${m.title}`}
                  value={m.status}
                  onChange={(e) => handleMilestoneChange(m.id, e.target.value as MilestoneStatus)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold focus:outline-none cursor-pointer ${
                    m.status === 'completed'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : m.status === 'in_progress'
                        ? 'border-blue-300 bg-blue-50 text-blue-800'
                        : m.status === 'on_hold'
                          ? 'border-amber-300 bg-amber-50 text-amber-800'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {MILESTONE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {formatMilestoneStatus(st)}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Progress Updates & Deliverables */}
      {activeTab === 'updates' && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Publish Update */}
          <div className="bg-white rounded-[2rem] border border-slate-200 p-6 shadow-sm space-y-5">
            <div>
              <h3 className="text-lg font-display font-bold text-blue-950">
                Publish Client Progress Update
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Visible immediately on the client&apos;s tracking page (read-only for clients).
              </p>
            </div>

            <form onSubmit={handlePostUpdate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Update Title *
                </label>
                <input
                  type="text"
                  required
                  value={updateTitle}
                  onChange={(e) => setUpdateTitle(e.target.value)}
                  placeholder="e.g. Homepage Design Ready for Review"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description *
                </label>
                <textarea
                  rows={4}
                  required
                  value={updateDescription}
                  onChange={(e) => setUpdateDescription(e.target.value)}
                  placeholder="Share what was completed and any next steps for the client..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Optional Screenshot or HTTPS Link
                </label>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-blue-950 hover:bg-slate-100 cursor-pointer">
                    <ImageIcon size={14} />
                    Upload Screenshot
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageUploadForUpdate}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="url"
                    value={isSafeInlineImageDataUrl(updateAttachmentUrl) ? '' : updateAttachmentUrl}
                    onChange={(e) => {
                      setUpdateAttachmentUrl(e.target.value);
                      setUpdateAttachmentName('Preview Link');
                    }}
                    placeholder="Or paste https:// preview URL..."
                    className="flex-1 min-w-[200px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
                  />
                </div>
                {updateAttachmentUrl && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900">
                    <span className="truncate">
                      Attached: {updateAttachmentName || 'Attachment ready'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setUpdateAttachmentUrl('');
                        setUpdateAttachmentName('');
                      }}
                      className="font-bold text-red-700 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={postingUpdate}
                className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-orange-600 disabled:opacity-50 cursor-pointer"
              >
                {postingUpdate ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Send size={14} />
                )}
                Publish Update
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Published Updates ({updates.length})
              </p>
              {updates.length === 0 ? (
                <p className="text-xs text-slate-500">No updates published yet.</p>
              ) : (
                updates.map((u) => (
                  <div key={u.id} className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-blue-950">{u.title}</p>
                      <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                        {formatDateTimeTimestamp(u.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 whitespace-pre-line">{u.description}</p>
                    {isSafeInlineImageDataUrl(u.attachmentUrl) && (
                      <img
                        src={u.attachmentUrl}
                        alt={u.attachmentName || u.title}
                        className="mt-2 max-h-48 rounded-lg border border-slate-200 object-contain"
                      />
                    )}
                    {isSafeExternalHttpsUrl(u.attachmentUrl) && (
                      <a
                        href={u.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline pt-1"
                      >
                        <ExternalLink size={12} />
                        {u.attachmentName || 'Open Attachment'}
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Deliverables Manager */}
          <div className="bg-white rounded-[2rem] border border-slate-200 p-6 shadow-sm space-y-5">
            <div>
              <h3 className="text-lg font-display font-bold text-blue-950">
                Project Deliverables
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Share staging URLs, Figma mockups, final live links, or design screenshots with the
                client.
              </p>
            </div>

            <form onSubmit={handleAddDeliverable} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Deliverable Title *
                </label>
                <input
                  type="text"
                  required
                  value={delTitle}
                  onChange={(e) => setDelTitle(e.target.value)}
                  placeholder="e.g. Live Staging Preview Link"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Short Note (optional)
                </label>
                <input
                  type="text"
                  value={delDescription}
                  onChange={(e) => setDelDescription(e.target.value)}
                  placeholder="e.g. Review desktop and mobile layouts"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Deliverable Link (https://) or Image Screenshot *
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="url"
                    required={!isSafeInlineImageDataUrl(delUrl)}
                    value={isSafeInlineImageDataUrl(delUrl) ? '' : delUrl}
                    onChange={(e) => setDelUrl(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 min-w-[200px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
                  />
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-blue-950 hover:bg-slate-100 cursor-pointer">
                    <ImageIcon size={14} />
                    Or Upload Image
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleDeliverableImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                {isSafeInlineImageDataUrl(delUrl) && (
                  <p className="text-xs font-semibold text-emerald-700">
                    Image deliverable attached and ready to save.
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={addingDeliverable}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
              >
                {addingDeliverable ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Upload size={14} />
                )}
                Add Deliverable
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Shared Deliverables ({(project.deliverables || []).length})
              </p>
              {(project.deliverables || []).length === 0 ? (
                <p className="text-xs text-slate-500">No deliverables uploaded yet.</p>
              ) : (
                (project.deliverables || []).map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-slate-200 p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-blue-950">{d.title}</p>
                      {d.description && (
                        <p className="text-xs text-slate-600 mt-0.5">{d.description}</p>
                      )}
                      {isSafeExternalHttpsUrl(d.url) && (
                        <a
                          href={d.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline mt-1"
                        >
                          <ExternalLink size={12} />
                          Open Deliverable Link
                        </a>
                      )}
                      {isSafeInlineImageDataUrl(d.url) && (
                        <img
                          src={d.url}
                          alt={d.title}
                          className="mt-2 max-h-36 rounded-lg border border-slate-200 object-contain"
                        />
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveDeliverable(d.id)}
                      aria-label={`Remove ${d.title}`}
                      className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Client Revision Requests */}
      {activeTab === 'requests' && (
        <div className="bg-white rounded-[2rem] border border-slate-200 p-6 md:p-8 shadow-sm space-y-5">
          <div>
            <h3 className="text-lg font-display font-bold text-blue-950">
              Client Edit &amp; Revision Requests ({requests.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Review submitted client edit requests, reply with guidance or scope notes, and update
              their status.
            </p>
          </div>

          {requests.length === 0 ? (
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-8 text-center text-sm text-slate-500">
              No client revision requests submitted yet for this project.
            </div>
          ) : (
            <div className="space-y-4">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-bold text-blue-950">{req.title}</h4>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg ${
                            req.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : req.status === 'declined'
                                ? 'bg-red-50 text-red-700'
                                : req.status === 'approved' || req.status === 'in_progress'
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {formatRevisionStatus(req.status)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Section: <strong className="text-slate-700">{req.affectedSection}</strong> ·
                        Submitted {formatDateTimeTimestamp(req.createdAt)}
                        {req.completedAt
                          ? ` · Completed ${formatDateTimeTimestamp(req.completedAt)}`
                          : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setReviewTarget(req);
                        setReviewStatus(req.status);
                        setReviewResponse(req.adminResponse || '');
                      }}
                      className="rounded-xl bg-blue-950 px-4 py-2 text-xs font-bold text-white hover:bg-blue-900 cursor-pointer"
                    >
                      Review / Respond
                    </button>
                  </div>

                  <p className="text-sm text-slate-700 whitespace-pre-line">{req.description}</p>

                  {isSafeInlineImageDataUrl(req.attachmentUrl) && (
                    <img
                      src={req.attachmentUrl}
                      alt={req.attachmentName || req.title}
                      className="max-h-56 rounded-xl border border-slate-200 object-contain"
                    />
                  )}
                  {isSafeExternalHttpsUrl(req.attachmentUrl) && (
                    <a
                      href={req.attachmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                    >
                      <ExternalLink size={13} />
                      {req.attachmentName || 'View Reference Link'}
                    </a>
                  )}

                  {req.adminResponse && (
                    <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-3.5 text-xs text-blue-950">
                      <p className="font-bold mb-1">Agency Response:</p>
                      <p className="whitespace-pre-line">{req.adminResponse}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: History (Client-Visible & Internal Admin Audit) */}
      {activeTab === 'history' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="bg-white rounded-[2rem] border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h3 className="text-base font-display font-bold text-blue-950">
                Client-Visible Project History
              </h3>
              <p className="text-xs text-slate-500">
                Shown chronologically in the public client portal. Never includes private notes.
              </p>
            </div>
            <div className="space-y-3">
              {publicHistory.length === 0 ? (
                <p className="text-xs text-slate-500">No events recorded yet.</p>
              ) : (
                publicHistory.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-blue-950">{h.eventType}</span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {formatDateTimeTimestamp(h.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{h.summary}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white rounded-[2rem] border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h3 className="text-base font-display font-bold text-blue-950 flex items-center gap-1.5">
                <Lock size={15} className="text-orange-600" />
                Internal Admin Audit History
              </h3>
              <p className="text-xs text-slate-500">
                Strictly admin-only record of actions, responsible admin, and previous/new values.
              </p>
            </div>
            <div className="space-y-3">
              {adminHistory.length === 0 ? (
                <p className="text-xs text-slate-500">No internal audit events yet.</p>
              ) : (
                adminHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-blue-950">{entry.action}</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {formatDateTimeTimestamp(entry.createdAt)}
                      </span>
                    </div>
                    <p className="text-slate-500">
                      By: <span className="font-mono text-slate-700">{entry.adminEmail}</span>
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                      <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                        <span className="text-slate-400 block">Previous</span>
                        <span className="text-slate-700">{entry.previousValue}</span>
                      </div>
                      <div className="rounded-lg bg-blue-50/60 px-2.5 py-1.5">
                        <span className="text-blue-500 block">New</span>
                        <span className="font-semibold text-blue-950">{entry.newValue}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Private Admin Notes */}
      {activeTab === 'notes' && (
        <div className="bg-white rounded-[2rem] border border-amber-200 p-6 md:p-8 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-display font-bold text-blue-950 flex items-center gap-2">
                <Lock size={18} className="text-amber-700" />
                Private Admin Notes
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Exclusively for internal negotiations, payment arrangements, special agreements, and
                reminders. Enforced admin-only via Firestore Security Rules—never accessible to
                clients.
              </p>
            </div>
            <button
              type="button"
              disabled={savingNotes}
              onClick={handleSavePrivateNotes}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
            >
              {savingNotes ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Private Notes
            </button>
          </div>

          <textarea
            rows={8}
            value={privateNotes}
            onChange={(e) => setPrivateNotes(e.target.value)}
            placeholder="Write internal administrative notes here..."
            className="w-full rounded-2xl border border-amber-200 bg-amber-50/40 px-4 py-3.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
          />
          <p className="text-xs text-slate-500">
            Last updated: {formatDateTimeTimestamp(project.updatedAt)} · Expected delivery:{' '}
            {formatDateString(project.expectedDeliveryDate)}
          </p>
        </div>
      )}

      {/* Tab: Website Handover Guide (PDF Upload Only) */}
      {activeTab === 'guide' && (
        <form
          onSubmit={handleUploadAndEmailGuidePdf}
          className="bg-white rounded-[2rem] border border-slate-200 p-6 md:p-8 shadow-sm space-y-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-orange-600">
                Post-Delivery PDF Documentation
              </span>
              <h3 className="text-lg font-display font-bold text-blue-950 flex items-center gap-2 mt-0.5">
                <BookOpen size={18} className="text-orange-600" />
                Website Handover Guide (PDF)
              </h3>
              <p className="text-xs text-slate-600 mt-1 max-w-2xl">
                Upload your finished Website Handover Guide PDF (exported from Google Docs). It will
                appear immediately on the client&apos;s Track My Project page and be emailed as a PDF
                attachment to the project owner ({project.clientEmail}) with a short note inviting
                them to open it.
              </p>
            </div>
          </div>

          {project.handoverGuide?.fileName && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <FileText size={20} />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Current Uploaded PDF Guide
                  </span>
                  <p className="text-sm font-bold text-blue-950 truncate mt-0.5">
                    {project.handoverGuide.fileName}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {(project.handoverGuide.fileSizeBytes / 1024).toFixed(0)} KB · Uploaded{' '}
                    {formatDateTimeTimestamp(project.handoverGuide.updatedAt)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={downloadingGuide}
                  onClick={handleDownloadGuidePdf}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-blue-950 hover:border-blue-950 disabled:opacity-50 cursor-pointer"
                >
                  {downloadingGuide ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Download size={14} />
                  )}
                  Download PDF
                </button>
                <button
                  type="button"
                  disabled={resendingGuide || uploadingGuidePdf}
                  onClick={handleResendGuideEmail}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-950 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
                >
                  {resendingGuide ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Mail size={14} />
                  )}
                  Resend PDF by Email
                </button>
              </div>
            </div>
          )}

          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 md:p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-950 text-orange-400 flex items-center justify-center mx-auto">
              <Upload size={22} />
            </div>
            <div>
              <p className="text-sm font-bold text-blue-950">
                {project.handoverGuide?.fileName
                  ? 'Upload a New PDF to Replace the Current Guide'
                  : 'Upload Website Handover Guide PDF'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                PDF format only (.pdf) · Maximum size 3.5 MB
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-5 py-2.5 text-xs font-bold text-blue-950 hover:border-blue-950 cursor-pointer shadow-xs">
                <FileText size={14} className="text-orange-600" />
                {selectedGuidePdf ? 'Choose Different PDF' : 'Choose PDF File'}
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleSelectGuidePdf}
                  className="hidden"
                />
              </label>

              {selectedGuidePdf && (
                <button
                  type="submit"
                  disabled={uploadingGuidePdf}
                  className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-orange-600 disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {uploadingGuidePdf ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Send size={14} />
                  )}
                  {uploadingGuidePdf
                    ? 'Uploading & Emailing...'
                    : project.handoverGuide?.fileName
                      ? 'Replace & Email PDF Guide'
                      : 'Upload & Email PDF Guide'}
                </button>
              )}
            </div>

            {selectedGuidePdf && (
              <p className="text-xs font-semibold text-blue-950 bg-blue-50 border border-blue-200 rounded-xl px-4 py-2 inline-block">
                Ready to upload: <span className="font-bold">{selectedGuidePdf.name}</span> (
                {(selectedGuidePdf.size / 1024).toFixed(0)} KB)
              </p>
            )}
          </div>
        </form>
      )}

      {/* Modal: Review Revision Request */}
      {reviewTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-display font-bold text-blue-950">
              Review Revision Request
            </h3>
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs space-y-1">
              <p className="font-bold text-slate-900 text-sm">{reviewTarget.title}</p>
              <p className="text-slate-500">Affected Section: {reviewTarget.affectedSection}</p>
              <p className="text-slate-700 pt-1 whitespace-pre-line">{reviewTarget.description}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Request Status
              </label>
              <select
                value={reviewStatus}
                onChange={(e) => setReviewStatus(e.target.value as RevisionRequestStatus)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              >
                {REVISION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {formatRevisionStatus(s)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Administrator Response (visible to client)
              </label>
              <textarea
                rows={4}
                value={reviewResponse}
                onChange={(e) => setReviewResponse(e.target.value)}
                placeholder="Write a clear response, ETA, or out-of-scope pricing note for the client..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={savingReview}
                onClick={() => setReviewTarget(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingReview}
                onClick={handleSaveReview}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
              >
                {savingReview ? <Loader2 size={14} className="animate-spin" /> : null}
                Save Response
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirmation Dialogs (Complete / Cancel / Archive) */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-display font-bold text-blue-950 flex items-center gap-2">
              {confirmAction === 'save_completed' ? (
                <>
                  <CheckCircle2 size={20} className="text-emerald-700" />
                  Mark Project as Completed?
                </>
              ) : confirmAction === 'save_cancelled' ? (
                <>
                  <Clock size={20} className="text-red-700" />
                  Mark Project as Cancelled?
                </>
              ) : confirmAction === 'archive' ? (
                'Archive This Project?'
              ) : (
                'Restore Archived Project?'
              )}
            </h3>

            <p className="text-sm text-slate-600">
              {confirmAction === 'save_completed' ? (
                <>
                  This marks <strong>{project.title}</strong> as <strong>Completed</strong> (100%
                  progress) and records a completion event on the client portal.
                  {referralId
                    ? ' The associated referral will also be marked Project Completed—commissions will NOT be auto-approved and still require full client payment and manual admin approval.'
                    : ''}
                </>
              ) : confirmAction === 'save_cancelled' ? (
                <>
                  Marking <strong>{project.title}</strong> as <strong>Cancelled</strong> prevents
                  new client edit request submissions on the public portal.
                </>
              ) : confirmAction === 'archive' ? (
                <>
                  Archiving <strong>{project.title}</strong> moves it to the Archived filter and
                  locks new client edit requests while preserving full history.
                </>
              ) : (
                <>
                  Restoring <strong>{project.title}</strong> returns it to your active projects
                  list.
                </>
              )}
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={savingOverview}
                onClick={() => setConfirmAction(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingOverview}
                onClick={() => {
                  if (confirmAction === 'archive') {
                    void handleConfirmArchiveToggle(true);
                  } else if (confirmAction === 'unarchive') {
                    void handleConfirmArchiveToggle(false);
                  } else {
                    void executeSaveOverview();
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer ${
                  confirmAction === 'save_cancelled'
                    ? 'bg-red-700 hover:bg-red-800'
                    : confirmAction === 'save_completed'
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-blue-950 hover:bg-blue-900'
                }`}
              >
                {savingOverview ? <Loader2 size={14} className="animate-spin" /> : null}
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

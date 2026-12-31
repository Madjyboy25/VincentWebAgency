import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  DollarSign,
  Eye,
  FileText,
  FolderKanban,
  Inbox,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  PlusCircle,
  Search,
  Shield,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ADMIN_EMAIL, FIREBASE_PROJECT_ID } from '../../firebase/config';
import { PageSeo } from '../../seo/PageSeo';
import AdminFormSubmissionsSection from '../forms/AdminFormSubmissionsSection';
import AdminProjectsSection from '../projects/AdminProjectsSection';
import {
  approveReferral,
  markReferralAsPaid,
  notifyReferrerEmail,
  rejectReferral,
  subscribeToAllReferrals,
  subscribeToAllUsers,
  subscribeToRewardTransactions,
  updatePendingReferralPrice,
  updateReferralClientPaymentStatus,
  updateReferralProjectStatus,
} from '../../services/referralService';
import type {
  ClientPaymentStatus,
  ProjectStatus,
  ReferralRecord,
  RewardTransaction,
  UserProfile,
} from '../../types/referral';
import {
  calculateReferralPricing,
  formatClientPaymentStatus,
  formatCurrency,
  formatFirebaseError,
  formatProjectStatus,
  formatTimestamp,
  getEffectiveCommission,
  isLegacyFlatRewardRecord,
  isLegacyReferralCode,
  parseProjectPriceInput,
  roundCurrency,
} from '../../utils/referralUtils';
import AdminLegacyMigrationPanel from './AdminLegacyMigrationPanel';
import AdminRegisterReferralPanel from './AdminRegisterReferralPanel';
import ReferralAuthCard from './ReferralAuthCard';
import ToastBanner, { type ToastMessage, type ToastTone } from './ToastBanner';

type AdminSection = 'referrals' | 'projects' | 'forms';
type AdminTab = 'manage' | 'register' | 'migration' | 'ledger';
type ReferralFilter = 'all' | 'pending' | 'approved' | 'rejected' | 'paid' | 'unpaid';

interface AdminReferralDashboardProps {
  initialSection?: AdminSection;
}

export default function AdminReferralDashboard({
  initialSection = 'referrals',
}: AdminReferralDashboardProps) {
  const navigate = useNavigate();
  const { user, authLoading, isAdmin, isVerified, signOutUser } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const [activeSection, setActiveSection] = useState<AdminSection>(initialSection);
  const [activeTab, setActiveTab] = useState<AdminTab>('manage');
  const [filter, setFilter] = useState<ReferralFilter>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  const handleSwitchSection = (nextSection: AdminSection) => {
    setActiveSection(nextSection);
    const nextPath =
      nextSection === 'projects'
        ? '/admin/projects'
        : nextSection === 'forms'
          ? '/admin/forms'
          : '/admin/referrals';
    navigate(nextPath, {
      replace: true,
    });
  };

  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [transactions, setTransactions] = useState<RewardTransaction[]>([]);
  const [loadingReferrals, setLoadingReferrals] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingLedger, setLoadingLedger] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Action Modals
  const [detailRecord, setDetailRecord] = useState<ReferralRecord | null>(null);
  const [editPriceTarget, setEditPriceTarget] = useState<ReferralRecord | null>(null);
  const [editPriceInput, setEditPriceInput] = useState('');
  const [clientPayTarget, setClientPayTarget] = useState<ReferralRecord | null>(null);
  const [approveTarget, setApproveTarget] = useState<ReferralRecord | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ReferralRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [payTarget, setPayTarget] = useState<ReferralRecord | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [transactionReference, setTransactionReference] = useState('');
  const [processingAction, setProcessingAction] = useState(false);
  const [updatingRowId, setUpdatingRowId] = useState<string | null>(null);

  const notify = useCallback((tone: ToastTone, text: string) => {
    setToast({ id: Date.now(), tone, text });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!isAdmin) {
      setReferrals([]);
      setUsers([]);
      setTransactions([]);
      setLoadingReferrals(false);
      setLoadingUsers(false);
      setLoadingLedger(false);
      return;
    }

    setLoadingReferrals(true);
    setLoadingUsers(true);
    setLoadingLedger(true);
    setDataError(null);

    const unsubReferrals = subscribeToAllReferrals(
      (list) => {
        setReferrals(list);
        setLoadingReferrals(false);
      },
      (err) => {
        setLoadingReferrals(false);
        setDataError(formatFirebaseError(err));
      }
    );

    const unsubUsers = subscribeToAllUsers(
      (list) => {
        setUsers(list);
        setLoadingUsers(false);
      },
      (err) => {
        setLoadingUsers(false);
        setDataError((prev) => prev || formatFirebaseError(err));
      }
    );

    const unsubLedger = subscribeToRewardTransactions(
      (list) => {
        setTransactions(list);
        setLoadingLedger(false);
      },
      (err) => {
        setLoadingLedger(false);
        setDataError((prev) => prev || formatFirebaseError(err));
      }
    );

    return () => {
      unsubReferrals();
      unsubUsers();
      unsubLedger();
    };
  }, [isAdmin]);

  // Keep open detail modal synced with real-time updates
  const liveDetailRecord = useMemo(() => {
    if (!detailRecord) return null;
    return referrals.find((r) => r.id === detailRecord.id) || detailRecord;
  }, [detailRecord, referrals]);

  const parsedEditPrice = useMemo(() => parseProjectPriceInput(editPriceInput), [editPriceInput]);
  const liveEditPricing = useMemo(
    () => (parsedEditPrice ? calculateReferralPricing(parsedEditPrice) : null),
    [parsedEditPrice]
  );

  const stats = useMemo(() => {
    const total = referrals.length;
    const pending = referrals.filter((r) => r.status === 'pending').length;
    const approvedList = referrals.filter((r) => r.status === 'approved');
    const approved = approvedList.length;
    const rejected = referrals.filter((r) => r.status === 'rejected').length;

    const totalCommissionApproved = roundCurrency(
      approvedList.reduce((sum, r) => sum + getEffectiveCommission(r), 0)
    );
    const totalCommissionPaid = roundCurrency(
      approvedList
        .filter((r) => r.paymentStatus === 'paid')
        .reduce((sum, r) => sum + getEffectiveCommission(r), 0)
    );
    const totalOutstanding = roundCurrency(
      Math.max(0, totalCommissionApproved - totalCommissionPaid)
    );
    const legacyCount = users.filter((u) => isLegacyReferralCode(u.referralCode, u.uid)).length;

    return {
      total,
      pending,
      approved,
      rejected,
      totalCommissionApproved,
      totalCommissionPaid,
      totalOutstanding,
      legacyCount,
    };
  }, [referrals, users]);

  const filteredReferrals = useMemo(() => {
    const term = search.trim().toLowerCase();
    return referrals.filter((r) => {
      if (filter === 'pending' && r.status !== 'pending') return false;
      if (filter === 'approved' && r.status !== 'approved') return false;
      if (filter === 'rejected' && r.status !== 'rejected') return false;
      if (filter === 'paid' && r.paymentStatus !== 'paid') return false;
      if (filter === 'unpaid' && !(r.status === 'approved' && r.paymentStatus === 'pending')) {
        return false;
      }

      if (!term) return true;
      return [
        r.id,
        r.referralCode,
        r.referredBusinessName,
        r.businessOwnerName,
        r.referrerName,
        r.referrerEmail,
      ]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [referrals, filter, search]);

  const handleProjectStatusChange = async (record: ReferralRecord, nextStatus: ProjectStatus) => {
    if (record.status !== 'pending') return;
    setUpdatingRowId(record.id);
    try {
      await updateReferralProjectStatus(record.id, nextStatus);
      notify(
        'success',
        `Project status for ${record.referredBusinessName} updated to ${formatProjectStatus(nextStatus)}.`
      );
    } catch (err) {
      notify('error', formatFirebaseError(err));
    } finally {
      setUpdatingRowId(null);
    }
  };

  const handleConfirmClientPaymentToggle = async (
    record: ReferralRecord,
    nextStatus: ClientPaymentStatus
  ) => {
    setProcessingAction(true);
    try {
      await updateReferralClientPaymentStatus(record.id, nextStatus);
      notify(
        'success',
        nextStatus === 'paid'
          ? `Confirmed full client payment for ${record.referredBusinessName}.`
          : `Marked client payment as Unpaid for ${record.referredBusinessName}.`
      );
      setClientPayTarget(null);
    } catch (err) {
      notify('error', formatFirebaseError(err));
    } finally {
      setProcessingAction(false);
    }
  };

  const handleSaveEditedPrice = async () => {
    if (!editPriceTarget || !user || !parsedEditPrice) return;
    setProcessingAction(true);
    try {
      await updatePendingReferralPrice(user.uid, editPriceTarget.id, parsedEditPrice);
      notify(
        'success',
        `Updated project price for ${editPriceTarget.referredBusinessName} to ${formatCurrency(parsedEditPrice)} and recalculated discount & commission.`
      );
      setEditPriceTarget(null);
      setEditPriceInput('');
    } catch (err) {
      notify('error', formatFirebaseError(err));
    } finally {
      setProcessingAction(false);
    }
  };

  const handleConfirmApprove = async () => {
    if (!approveTarget || !user) return;
    setProcessingAction(true);
    try {
      await approveReferral(user.uid, approveTarget.id);
      const idToken = await user.getIdToken();
      const emailed = await notifyReferrerEmail(idToken, {
        event: 'approved',
        referralId: approveTarget.id,
      });
      notify(
        'success',
        emailed
          ? 'Referral approved, commission preserved in ledger, and approval email sent to the referrer.'
          : 'Referral approved and commission preserved in the ledger.'
      );
      setApproveTarget(null);
    } catch (err) {
      notify('error', formatFirebaseError(err));
    } finally {
      setProcessingAction(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget || !user) return;
    const trimmedReason = rejectReason.trim();
    if (trimmedReason.length < 3) {
      notify('error', 'Please enter why this referral is being cancelled before confirming.');
      return;
    }
    setProcessingAction(true);
    try {
      await rejectReferral(user.uid, rejectTarget.id, trimmedReason);
      const idToken = await user.getIdToken();
      const emailed = await notifyReferrerEmail(idToken, {
        event: 'rejected',
        referralId: rejectTarget.id,
      });
      notify(
        'info',
        emailed
          ? 'Referral cancelled, reason saved to the referrer dashboard, and email sent.'
          : 'Referral cancelled and reason saved to the referrer dashboard.'
      );
      setRejectTarget(null);
      setRejectReason('');
    } catch (err) {
      notify('error', formatFirebaseError(err));
    } finally {
      setProcessingAction(false);
    }
  };

  const handleConfirmPay = async () => {
    if (!payTarget || !user) return;
    setProcessingAction(true);
    try {
      await markReferralAsPaid(user.uid, payTarget.id, {
        paymentMethod,
        transactionReference,
      });
      notify('success', 'Commission marked as paid.');
      setPayTarget(null);
      setPaymentMethod('');
      setTransactionReference('');
    } catch (err) {
      notify('error', formatFirebaseError(err));
    } finally {
      setProcessingAction(false);
    }
  };

  const handleLogOut = async () => {
    setLoggingOut(true);
    try {
      await signOutUser();
      notify('info', 'You have been logged out.');
    } catch (err) {
      notify('error', formatFirebaseError(err));
    } finally {
      setLoggingOut(false);
    }
  };

  const canApproveRecord = (r: ReferralRecord) =>
    r.status === 'pending' &&
    r.projectStatus === 'completed' &&
    r.clientPaymentStatus === 'paid';

  const getApproveBlockedReason = (r: ReferralRecord): string => {
    const missing: string[] = [];
    if (r.projectStatus !== 'completed') missing.push('project completion');
    if (r.clientPaymentStatus !== 'paid') missing.push('full client payment');
    if (missing.length === 0) return '';
    return `Requires ${missing.join(' and ')} before approving`;
  };

  return (
    <>
      <PageSeo
        title={
          activeSection === 'projects'
            ? 'Admin Project Management'
            : activeSection === 'forms'
              ? 'Admin Form Submissions'
              : 'Admin Referral Management'
        }
        description="Authorized administrator console for managing Vincent Web Agency projects, form submissions, client progress tracking, referrals, discounts, and commissions."
        noIndex
      />

      <div className="max-w-[90rem] mx-auto space-y-6 pb-12">
        {/* Top Breadcrumb & Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to="/referral-program"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-950 mb-2"
            >
              <ArrowLeft size={14} />
              Back to Referral Program
            </Link>
            <h1 className="text-2xl md:text-3xl font-display font-extrabold text-blue-950 flex items-center gap-2.5">
              <Shield size={24} className="text-orange-600" />
              {activeSection === 'projects'
                ? 'Admin Project Management'
                : activeSection === 'forms'
                  ? 'Admin Form Submissions'
                  : 'Admin Referral Management'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            {isAdmin && activeSection === 'referrals' && (
              <button
                type="button"
                onClick={() => setActiveTab('register')}
                className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-orange-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                <PlusCircle size={16} />
                Register New Referral
              </button>
            )}
            {user && (
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogOut}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:border-red-300 hover:text-red-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {loggingOut ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}
                Log Out
              </button>
            )}
          </div>
        </div>

        {/* Primary Admin Dashboard Navigation (Referrals | Projects) */}
        {isAdmin && (
          <nav
            aria-label="Admin dashboard sections"
            className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4"
          >
            <button
              type="button"
              onClick={() => handleSwitchSection('projects')}
              className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-bold transition-colors cursor-pointer ${
                activeSection === 'projects'
                  ? 'bg-blue-950 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-blue-950 hover:text-blue-950'
              }`}
            >
              <FolderKanban size={16} />
              Projects
            </button>
            <button
              type="button"
              onClick={() => handleSwitchSection('forms')}
              className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-bold transition-colors cursor-pointer ${
                activeSection === 'forms'
                  ? 'bg-blue-950 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-blue-950 hover:text-blue-950'
              }`}
            >
              <Inbox size={16} />
              Form Submissions
            </button>
            <button
              type="button"
              onClick={() => handleSwitchSection('referrals')}
              className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-bold transition-colors cursor-pointer ${
                activeSection === 'referrals'
                  ? 'bg-blue-950 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-blue-950 hover:text-blue-950'
              }`}
            >
              <Users size={16} />
              Referrals ({stats.total})
            </button>
          </nav>
        )}

        {/* Authorization Gate */}
        {authLoading ? (
          <div className="bg-white rounded-[2rem] border border-slate-200 p-12 flex items-center justify-center gap-3 text-slate-600">
            <Loader2 size={20} className="animate-spin text-blue-950" />
            <span className="text-sm font-medium">Checking administrator authorization...</span>
          </div>
        ) : !user ? (
          <div className="max-w-2xl mx-auto space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
              Sign in with the verified administrator account (
              <span className="font-mono font-semibold">{ADMIN_EMAIL}</span>) to access referral
              management.
            </div>
            <ReferralAuthCard onNotify={notify} defaultMode="signin" />
          </div>
        ) : !isAdmin ? (
          <div className="bg-white rounded-[2rem] border border-red-200 p-10 text-center max-w-xl mx-auto shadow-sm">
            <Lock size={32} className="mx-auto text-red-600 mb-3" />
            <h2 className="text-xl font-display font-bold text-slate-950">Access Restricted</h2>
            <p className="text-sm text-slate-600 mt-2">
              You do not have permission to perform this action. Referral administration is
              restricted by Firestore Security Rules to the verified administrator account.
            </p>
            {user.email?.toLowerCase() === ADMIN_EMAIL && !isVerified && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 mt-4">
                Your administrator email is signed in, but your email verification status is not
                confirmed yet. Return to the Referral Program page to verify your email and refresh
                your session.
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/referral-program"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-950 px-5 py-3 text-sm font-bold text-white hover:bg-blue-900 transition-colors"
              >
                Return to Referral Program
              </Link>
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogOut}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:border-red-300 hover:text-red-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loggingOut ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}
                Log Out
              </button>
            </div>
          </div>
        ) : activeSection === 'projects' ? (
          <AdminProjectsSection
            adminUid={user.uid}
            adminEmail={user.email || ''}
            onNotify={notify}
          />
        ) : activeSection === 'forms' ? (
          <AdminFormSubmissionsSection onNotify={notify} />
        ) : (
          <>
            {dataError && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-800 flex items-start gap-3"
              >
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-bold">Firestore Permission or Connection Notice</p>
                  <p className="text-xs mt-1">{dataError}</p>
                </div>
              </div>
            )}

            {/* Admin KPI Metrics Strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <p className="text-xs font-medium text-slate-500">Total Referrals</p>
                <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-blue-950">
                  {stats.total}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <p className="text-xs font-medium text-slate-500">Pending</p>
                <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-amber-700">
                  {stats.pending}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <p className="text-xs font-medium text-slate-500">Approved</p>
                <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-emerald-700">
                  {stats.approved}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <p className="text-xs font-medium text-slate-500">Rejected</p>
                <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-red-700">
                  {stats.rejected}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <p className="text-xs font-medium text-slate-500">Commission Approved</p>
                <p className="mt-1.5 font-mono tabular-nums text-xl font-bold text-blue-950">
                  {formatCurrency(stats.totalCommissionApproved)}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <p className="text-xs font-medium text-slate-500">Commission Paid</p>
                <p className="mt-1.5 font-mono tabular-nums text-xl font-bold text-emerald-700">
                  {formatCurrency(stats.totalCommissionPaid)}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4 col-span-2 md:col-span-2 lg:col-span-1">
                <p className="text-xs font-medium text-slate-500">Outstanding</p>
                <p className="mt-1.5 font-mono tabular-nums text-xl font-bold text-orange-600">
                  {formatCurrency(stats.totalOutstanding)}
                </p>
              </div>
            </div>

            {/* Admin Navigation Tabs */}
            <div className="inline-flex flex-wrap items-center gap-1 p-1.5 bg-slate-200/70 rounded-2xl">
              <button
                type="button"
                onClick={() => setActiveTab('manage')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'manage'
                    ? 'bg-white text-blue-950 shadow-sm'
                    : 'text-slate-600 hover:text-blue-950'
                }`}
              >
                <FileText size={14} />
                Manage Referrals ({stats.total})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('register')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'register'
                    ? 'bg-white text-blue-950 shadow-sm'
                    : 'text-slate-600 hover:text-blue-950'
                }`}
              >
                <PlusCircle size={14} />
                Register Referral
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('migration')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'migration'
                    ? 'bg-white text-blue-950 shadow-sm'
                    : 'text-slate-600 hover:text-blue-950'
                }`}
              >
                <Users size={14} />
                Legacy Migration ({stats.legacyCount})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ledger')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'ledger'
                    ? 'bg-white text-blue-950 shadow-sm'
                    : 'text-slate-600 hover:text-blue-950'
                }`}
              >
                <DollarSign size={14} />
                Commission Ledger ({transactions.length})
              </button>
            </div>

            {/* Tab 1: Manage Referrals Table */}
            {activeTab === 'manage' && (
              <div className="bg-white rounded-[2rem] border border-slate-200 overflow-hidden shadow-sm">
                <div className="p-5 md:p-6 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  {/* Filters */}
                  <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
                    {(
                      [
                        ['all', 'All'],
                        ['pending', 'Pending'],
                        ['approved', 'Approved'],
                        ['rejected', 'Rejected'],
                        ['paid', 'Paid'],
                        ['unpaid', 'Unpaid Commission'],
                      ] as [ReferralFilter, string][]
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setFilter(key)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                          filter === key
                            ? 'bg-white text-blue-950 shadow-sm'
                            : 'text-slate-600 hover:text-blue-950'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Search */}
                  <div className="relative w-full lg:w-80">
                    <Search
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search business, code, or referrer..."
                      aria-label="Search referrals"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                {loadingReferrals ? (
                  <div className="p-6 space-y-3" aria-busy="true">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
                    ))}
                  </div>
                ) : filteredReferrals.length === 0 ? (
                  <div className="p-12 text-center">
                    <p className="text-base font-bold text-blue-950">No matching referrals</p>
                    <p className="text-sm text-slate-500 mt-1">
                      {referrals.length === 0
                        ? 'Register your first verified referral to start tracking discounts and commissions.'
                        : 'Try clearing your search or switching to another filter tab.'}
                    </p>
                    {referrals.length === 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('register')}
                        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 cursor-pointer"
                      >
                        <PlusCircle size={16} />
                        Register First Referral
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          <th className="py-3.5 px-3">Code</th>
                          <th className="py-3.5 px-3">Referrer</th>
                          <th className="py-3.5 px-3">Business</th>
                          <th className="py-3.5 px-3 text-right">Original Price</th>
                          <th className="py-3.5 px-3 text-right">Discount (5%)</th>
                          <th className="py-3.5 px-3 text-right">Final Price</th>
                          <th className="py-3.5 px-3 text-right">Commission (10%)</th>
                          <th className="py-3.5 px-3">Project Status</th>
                          <th className="py-3.5 px-3">Client Payment</th>
                          <th className="py-3.5 px-3">Referral Status</th>
                          <th className="py-3.5 px-3">Commission Pay</th>
                          <th className="py-3.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {filteredReferrals.map((r) => {
                          const isLegacy = isLegacyFlatRewardRecord(r);
                          const commission = getEffectiveCommission(r);
                          const readyToApprove = canApproveRecord(r);
                          const blockedReason = getApproveBlockedReason(r);
                          const rowBusy = updatingRowId === r.id;

                          return (
                            <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3.5 px-3 font-mono font-bold text-blue-950 whitespace-nowrap">
                                {r.referralCode}
                              </td>
                              <td className="py-3.5 px-3">
                                <p className="font-semibold text-slate-900 whitespace-nowrap">
                                  {r.referrerName}
                                </p>
                                <p className="text-[11px] text-slate-500">{r.referrerEmail}</p>
                              </td>
                              <td className="py-3.5 px-3">
                                <p className="font-semibold text-slate-900 whitespace-nowrap">
                                  {r.referredBusinessName}
                                </p>
                                <p className="text-[11px] text-slate-500 whitespace-nowrap">
                                  {r.businessOwnerName}
                                </p>
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                                {isLegacy ? (
                                  <span className="font-sans text-[11px] text-slate-400">
                                    Legacy ($50)
                                  </span>
                                ) : (
                                  formatCurrency(r.originalProjectPrice || 0)
                                )}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono tabular-nums text-blue-700 whitespace-nowrap">
                                {isLegacy
                                  ? '—'
                                  : `-${formatCurrency(r.clientDiscountAmount || 0)}`}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                                {isLegacy ? '—' : formatCurrency(r.finalClientPrice || 0)}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-800 whitespace-nowrap">
                                {formatCurrency(commission)}
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                {r.status === 'pending' ? (
                                  <select
                                    aria-label={`Project status for ${r.referredBusinessName}`}
                                    disabled={rowBusy}
                                    value={r.projectStatus || 'not_started'}
                                    onChange={(e) =>
                                      handleProjectStatusChange(r, e.target.value as ProjectStatus)
                                    }
                                    className={`rounded-lg border px-2 py-1 text-xs font-semibold focus:outline-none cursor-pointer ${
                                      r.projectStatus === 'completed'
                                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                        : r.projectStatus === 'in_progress'
                                          ? 'border-blue-200 bg-blue-50 text-blue-800'
                                          : 'border-slate-200 bg-white text-slate-700'
                                    }`}
                                  >
                                    <option value="not_started">Not Started</option>
                                    <option value="in_progress">In Progress</option>
                                    <option value="completed">Completed</option>
                                  </select>
                                ) : (
                                  <span
                                    className={`text-xs font-semibold ${
                                      r.projectStatus === 'completed'
                                        ? 'text-emerald-700'
                                        : 'text-slate-500'
                                    }`}
                                  >
                                    {r.projectStatus
                                      ? formatProjectStatus(r.projectStatus)
                                      : isLegacy
                                        ? 'Legacy'
                                        : 'Not Started'}
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                {r.status === 'pending' ? (
                                  <button
                                    type="button"
                                    onClick={() => setClientPayTarget(r)}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                                      r.clientPaymentStatus === 'paid'
                                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                        : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                    }`}
                                  >
                                    {r.clientPaymentStatus === 'paid' ? (
                                      <>
                                        <CheckCircle2 size={12} /> Paid in Full
                                      </>
                                    ) : (
                                      'Confirm Paid'
                                    )}
                                  </button>
                                ) : (
                                  <span
                                    className={`text-xs font-semibold ${
                                      r.clientPaymentStatus === 'paid'
                                        ? 'text-emerald-700'
                                        : 'text-slate-500'
                                    }`}
                                  >
                                    {r.clientPaymentStatus
                                      ? formatClientPaymentStatus(r.clientPaymentStatus)
                                      : isLegacy
                                        ? 'Legacy'
                                        : 'Unpaid'}
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                {r.status === 'approved' ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                                    <CheckCircle2 size={14} /> Approved
                                  </span>
                                ) : r.status === 'rejected' ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
                                    <XCircle size={14} /> Rejected
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">
                                    <Clock size={14} /> Pending
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                {r.status === 'rejected' || r.paymentStatus === 'not_eligible' ? (
                                  <span className="text-xs text-slate-400">Not eligible</span>
                                ) : r.paymentStatus === 'paid' ? (
                                  <span className="text-xs font-bold text-emerald-700">Paid</span>
                                ) : (
                                  <span className="text-xs font-semibold text-amber-700">
                                    Pending
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setDetailRecord(r)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-950 hover:text-blue-950 cursor-pointer"
                                  >
                                    <Eye size={13} />
                                    View
                                  </button>
                                  {r.status === 'pending' && (
                                    <>
                                      <button
                                        type="button"
                                        title="Edit Original Project Price before approval"
                                        onClick={() => {
                                          setEditPriceTarget(r);
                                          setEditPriceInput(
                                            r.originalProjectPrice
                                              ? String(r.originalProjectPrice)
                                              : ''
                                          );
                                        }}
                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-950 hover:text-blue-950 cursor-pointer"
                                      >
                                        <Pencil size={12} />
                                        Price
                                      </button>
                                      <button
                                        type="button"
                                        disabled={!readyToApprove}
                                        title={
                                          readyToApprove
                                            ? `Approve referral (${formatCurrency(commission)} commission)`
                                            : blockedReason
                                        }
                                        onClick={() => setApproveTarget(r)}
                                        className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
                                      >
                                        Approve
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRejectTarget(r);
                                          setRejectReason('');
                                        }}
                                        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  )}
                                  {r.status === 'approved' && r.paymentStatus === 'pending' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPayTarget(r);
                                        setPaymentMethod('');
                                        setTransactionReference('');
                                      }}
                                      className="rounded-lg bg-blue-950 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-blue-900 cursor-pointer"
                                    >
                                      Mark Commission Paid
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Register Referral */}
            {activeTab === 'register' && (
              <AdminRegisterReferralPanel
                adminUid={user.uid}
                onRegistered={() => setActiveTab('manage')}
                onNotify={notify}
              />
            )}

            {/* Tab 3: Legacy Code Migration */}
            {activeTab === 'migration' && (
              <AdminLegacyMigrationPanel
                users={users}
                loading={loadingUsers}
                onNotify={notify}
              />
            )}

            {/* Tab 4: Commission Ledger & Security Diagnostics */}
            {activeTab === 'ledger' && (
              <div className="space-y-6">
                <div className="bg-white rounded-[2rem] border border-slate-200 overflow-hidden shadow-sm">
                  <div className="px-6 py-5 border-b border-slate-100">
                    <h2 className="text-lg font-display font-bold text-blue-950">
                      Commission Audit Ledger
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Immutable deterministic ledger records (
                      <span className="font-mono">{'{referralId}_approved'}</span> and{' '}
                      <span className="font-mono">{'{referralId}_paid'}</span>) preserving approved
                      commissions and preventing duplicate payouts.
                    </p>
                  </div>

                  {loadingLedger ? (
                    <div className="p-6 text-sm text-slate-500">Loading commission ledger...</div>
                  ) : transactions.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      No commission transactions recorded yet. Approving or paying a referral
                      creates an immutable ledger entry here.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                            <th className="py-3 px-6">Transaction ID</th>
                            <th className="py-3 px-4">Type</th>
                            <th className="py-3 px-4">Referral ID</th>
                            <th className="py-3 px-4">Referrer UID</th>
                            <th className="py-3 px-4 text-right">Amount</th>
                            <th className="py-3 px-6 text-right">Recorded</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                          {transactions.map((tx) => (
                            <tr key={tx.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-6 font-mono text-xs text-slate-700">
                                {tx.id}
                              </td>
                              <td className="py-3 px-4 font-semibold capitalize">
                                <span
                                  className={
                                    tx.transactionType === 'paid'
                                      ? 'text-emerald-700'
                                      : 'text-blue-950'
                                  }
                                >
                                  {tx.transactionType}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-slate-600">
                                {tx.referralId}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-slate-500">
                                {tx.referrerId}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                                {formatCurrency(tx.amount)}
                              </td>
                              <td className="py-3 px-6 text-right font-mono text-xs tabular-nums text-slate-500">
                                {formatTimestamp(tx.createdAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-6 text-xs text-slate-600 space-y-2">
                  <p className="text-sm font-bold text-blue-950">Firebase Environment Verification</p>
                  <div className="grid sm:grid-cols-3 gap-3 pt-1">
                    <div>
                      <span className="text-slate-400 block">Connected Project ID</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {FIREBASE_PROJECT_ID}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Admin Auth UID</span>
                      <span className="font-mono font-semibold text-slate-900 break-all">
                        {user.uid}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Verified Email Claim</span>
                      <span className="font-semibold text-emerald-700">
                        {user.email} (Verified)
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal: View Referral Details */}
      {liveDetailRecord && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 shadow-2xl space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-mono text-slate-500">
                  Referral ID: {liveDetailRecord.id}
                </p>
                <h3 className="text-xl font-display font-bold text-blue-950 mt-0.5">
                  {liveDetailRecord.referredBusinessName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailRecord(null)}
                aria-label="Close details"
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-6 text-sm">
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Business Information (Private)
                </p>
                <p>
                  <span className="text-slate-500">Business:</span>{' '}
                  <strong className="text-slate-900">
                    {liveDetailRecord.referredBusinessName}
                  </strong>
                </p>
                <p>
                  <span className="text-slate-500">Owner Name:</span>{' '}
                  <strong className="text-slate-900">{liveDetailRecord.businessOwnerName}</strong>
                </p>
                <p>
                  <span className="text-slate-500">Owner Email:</span>{' '}
                  <span className="text-slate-800">
                    {liveDetailRecord.businessOwnerEmail || 'Not provided'}
                  </span>
                </p>
                <p>
                  <span className="text-slate-500">Owner Phone:</span>{' '}
                  <span className="text-slate-800">
                    {liveDetailRecord.businessOwnerPhone || 'Not provided'}
                  </span>
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Referrer Information
                </p>
                <p>
                  <span className="text-slate-500">Name:</span>{' '}
                  <strong className="text-slate-900">{liveDetailRecord.referrerName}</strong>
                </p>
                <p>
                  <span className="text-slate-500">Code:</span>{' '}
                  <span className="font-mono font-bold text-blue-950">
                    {liveDetailRecord.referralCode}
                  </span>
                </p>
                <p>
                  <span className="text-slate-500">Email:</span>{' '}
                  <span className="text-slate-800 break-all">{liveDetailRecord.referrerEmail}</span>
                </p>
                <p>
                  <span className="text-slate-500">Country:</span>{' '}
                  <span className="text-slate-800">
                    {liveDetailRecord.referrerCountry || 'Not provided'}
                  </span>
                </p>
              </div>
            </div>

            {/* Pricing & Commission Breakdown */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Financial Breakdown
              </p>
              {isLegacyFlatRewardRecord(liveDetailRecord) ? (
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">Reward Model</span>
                    <strong className="text-slate-900">Historical Fixed Reward</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Preserved Reward Amount</span>
                    <strong className="font-mono text-emerald-700">
                      {formatCurrency(getEffectiveCommission(liveDetailRecord))}
                    </strong>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">Original Price</span>
                    <strong className="font-mono tabular-nums text-slate-900">
                      {formatCurrency(liveDetailRecord.originalProjectPrice || 0)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Client Discount (5%)</span>
                    <strong className="font-mono tabular-nums text-blue-700">
                      -{formatCurrency(liveDetailRecord.clientDiscountAmount || 0)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Final Client Price</span>
                    <strong className="font-mono tabular-nums text-blue-950">
                      {formatCurrency(liveDetailRecord.finalClientPrice || 0)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Referrer Commission (10%)</span>
                    <strong className="font-mono tabular-nums text-emerald-700">
                      {formatCurrency(getEffectiveCommission(liveDetailRecord))}
                    </strong>
                  </div>
                </div>
              )}
            </div>

            {/* Workflow Status & Audit Timestamps */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 grid sm:grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-slate-500 block">Project Status</span>
                <strong className="text-slate-900">
                  {formatProjectStatus(liveDetailRecord.projectStatus)}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Client Payment Status</span>
                <strong className="text-slate-900">
                  {formatClientPaymentStatus(liveDetailRecord.clientPaymentStatus)}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Referral Status</span>
                <strong className="text-slate-900 capitalize">{liveDetailRecord.status}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Commission Payment</span>
                <strong className="text-slate-900 capitalize">
                  {liveDetailRecord.paymentStatus === 'not_eligible'
                    ? 'Not eligible'
                    : liveDetailRecord.paymentStatus}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Registered</span>
                <span className="font-mono text-slate-700">
                  {formatTimestamp(liveDetailRecord.createdAt)}
                </span>
              </div>
              {liveDetailRecord.completedAt && (
                <div>
                  <span className="text-slate-500 block">Project Completed</span>
                  <span className="font-mono text-slate-700">
                    {formatTimestamp(liveDetailRecord.completedAt)}
                  </span>
                </div>
              )}
              {liveDetailRecord.clientPaidAt && (
                <div>
                  <span className="text-slate-500 block">Client Paid in Full</span>
                  <span className="font-mono text-slate-700">
                    {formatTimestamp(liveDetailRecord.clientPaidAt)}
                  </span>
                </div>
              )}
              {liveDetailRecord.approvedAt && (
                <div>
                  <span className="text-slate-500 block">Approved</span>
                  <span className="font-mono text-slate-700">
                    {formatTimestamp(liveDetailRecord.approvedAt)}
                  </span>
                </div>
              )}
              {liveDetailRecord.paidAt && (
                <div>
                  <span className="text-slate-500 block">Commission Paid</span>
                  <span className="font-mono text-slate-700">
                    {formatTimestamp(liveDetailRecord.paidAt)}
                  </span>
                </div>
              )}
              {liveDetailRecord.paymentMethod && (
                <div>
                  <span className="text-slate-500 block">Payment Method</span>
                  <span className="text-slate-800 font-medium">
                    {liveDetailRecord.paymentMethod}
                  </span>
                </div>
              )}
              {liveDetailRecord.transactionReference && (
                <div className="sm:col-span-2">
                  <span className="text-slate-500 block">Transaction Reference</span>
                  <span className="font-mono text-slate-800">
                    {liveDetailRecord.transactionReference}
                  </span>
                </div>
              )}
              {liveDetailRecord.rejectionReason && (
                <div className="sm:col-span-3">
                  <span className="text-slate-500 block">Rejection Reason</span>
                  <span className="text-red-800">{liveDetailRecord.rejectionReason}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setDetailRecord(null)}
                className="rounded-xl bg-blue-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-900 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edit Original Project Price (Pending only) */}
      {editPriceTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-5">
            <div>
              <h3 className="text-lg font-display font-bold text-blue-950">
                Update Original Project Price
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Changing the price for <strong>{editPriceTarget.referredBusinessName}</strong>{' '}
                before approval automatically recalculates the 5% client discount, final client
                price, and 10% referrer commission.
              </p>
            </div>

            <div>
              <label
                htmlFor="edit-original-price-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Original Project Price ($)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-slate-400">
                  $
                </span>
                <input
                  id="edit-original-price-input"
                  type="number"
                  inputMode="decimal"
                  min="1"
                  max="1000000"
                  step="0.01"
                  value={editPriceInput}
                  onChange={(e) => setEditPriceInput(e.target.value)}
                  placeholder="800.00"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-4 py-2.5 font-mono tabular-nums text-sm font-bold text-blue-950 focus:border-blue-950 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {liveEditPricing && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Original project price</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatCurrency(liveEditPricing.originalProjectPrice)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Client discount (5%)</span>
                  <span className="font-mono font-semibold text-blue-700">
                    -{formatCurrency(liveEditPricing.clientDiscountAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-700 font-semibold">Final client price</span>
                  <span className="font-mono font-bold text-blue-950">
                    {formatCurrency(liveEditPricing.finalClientPrice)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200">
                  <span className="font-bold text-emerald-950">Referrer commission (10%)</span>
                  <span className="font-mono font-extrabold text-emerald-700">
                    {formatCurrency(liveEditPricing.commissionAmount)}
                  </span>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={processingAction}
                onClick={() => setEditPriceTarget(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingAction || !liveEditPricing}
                onClick={handleSaveEditedPrice}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
              >
                {processingAction ? <Loader2 size={14} className="animate-spin" /> : null}
                Save Updated Price
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirm Client Payment */}
      {clientPayTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-display font-bold text-blue-950">
              {clientPayTarget.clientPaymentStatus === 'paid'
                ? 'Revert Client Payment Status?'
                : 'Confirm Full Client Payment'}
            </h3>
            {clientPayTarget.clientPaymentStatus === 'paid' ? (
              <p className="text-sm text-slate-600">
                Mark client payment for <strong>{clientPayTarget.referredBusinessName}</strong> back
                as <strong>Unpaid</strong>? While unpaid, the referral cannot be approved.
              </p>
            ) : (
              <div className="space-y-3 text-sm text-slate-600">
                <p>
                  Confirm that <strong>{clientPayTarget.referredBusinessName}</strong> has paid the
                  full discounted project price in full.
                </p>
                {!isLegacyFlatRewardRecord(clientPayTarget) && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Original project price</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {formatCurrency(clientPayTarget.originalProjectPrice || 0)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Client discount (5%)</span>
                      <span className="font-mono font-semibold text-blue-700">
                        -{formatCurrency(clientPayTarget.clientDiscountAmount || 0)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t border-slate-200 font-bold text-blue-950">
                      <span>Full discounted price due</span>
                      <span className="font-mono">
                        {formatCurrency(clientPayTarget.finalClientPrice || 0)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={processingAction}
                onClick={() => setClientPayTarget(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingAction}
                onClick={() =>
                  handleConfirmClientPaymentToggle(
                    clientPayTarget,
                    clientPayTarget.clientPaymentStatus === 'paid' ? 'unpaid' : 'paid'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
              >
                {processingAction ? <Loader2 size={14} className="animate-spin" /> : null}
                {clientPayTarget.clientPaymentStatus === 'paid'
                  ? 'Mark as Unpaid'
                  : 'Confirm Client Paid in Full'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Approve Confirmation */}
      {approveTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-display font-bold text-blue-950">
              Approve Referral &amp; Lock Commission?
            </h3>
            <p className="text-sm text-slate-600">
              Both requirements are confirmed for{' '}
              <strong>{approveTarget.referredBusinessName}</strong> (referred by{' '}
              <strong>{approveTarget.referrerName}</strong>): the website project is{' '}
              <strong>Completed</strong> and the client has <strong>Paid in Full</strong>.
            </p>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2 text-xs">
              {!isLegacyFlatRewardRecord(approveTarget) && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Original project price</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatCurrency(approveTarget.originalProjectPrice || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Client discount (5%)</span>
                    <span className="font-mono font-semibold text-blue-700">
                      -{formatCurrency(approveTarget.clientDiscountAmount || 0)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Final client price paid</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatCurrency(approveTarget.finalClientPrice || 0)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between pt-2 border-t border-emerald-200 text-sm">
                <span className="font-bold text-emerald-950">Referrer commission (10%)</span>
                <span className="font-mono font-extrabold text-emerald-700">
                  {formatCurrency(getEffectiveCommission(approveTarget))}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-500">
              This preserves the exact commission amount, creates an immutable ledger entry, and
              updates the referrer&apos;s dashboard. Commission payment status remains{' '}
              <strong>Pending</strong> until you manually mark it as paid.
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={processingAction}
                onClick={() => setApproveTarget(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingAction || !canApproveRecord(approveTarget)}
                onClick={handleConfirmApprove}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
              >
                {processingAction ? <Loader2 size={14} className="animate-spin" /> : null}
                Confirm Approval ({formatCurrency(getEffectiveCommission(approveTarget))})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Cancel / Reject Confirmation */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-display font-bold text-red-900">Cancel Referral?</h3>
            <p className="text-sm text-slate-600">
              Cancelling <strong>{rejectTarget.referredBusinessName}</strong> sets the commission to{' '}
              <strong>$0.00</strong> and marks payment as <strong>Not eligible</strong>. A cancelled
              referral cannot be approved afterward.
            </p>
            <div>
              <label
                htmlFor="reject-reason-input"
                className="block text-xs font-bold text-slate-800 mb-1.5"
              >
                Why is this referral being cancelled? <span className="text-red-600">*</span>
              </label>
              <textarea
                id="reject-reason-input"
                rows={4}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Type the reason clearly (e.g. Prospect decided not to move forward with the website project)."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-600 focus:bg-white focus:outline-none"
              />
              <p className="text-[11px] text-slate-500 mt-1.5">
                This reason is required — it will be emailed directly to{' '}
                <strong>{rejectTarget.referrerName}</strong> ({rejectTarget.referrerEmail}) and
                displayed in their Member Referral Dashboard.
              </p>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={processingAction}
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Keep Referral
              </button>
              <button
                type="button"
                disabled={processingAction || rejectReason.trim().length < 3}
                onClick={handleConfirmReject}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {processingAction ? <Loader2 size={14} className="animate-spin" /> : null}
                Cancel &amp; Email Referrer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Mark Commission as Paid Confirmation */}
      {payTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-display font-bold text-blue-950">
              Record Manual Commission Payment
            </h3>
            <p className="text-sm text-slate-600">
              Confirm that you have manually sent the{' '}
              <strong className="font-mono text-emerald-700">
                {formatCurrency(getEffectiveCommission(payTarget))}
              </strong>{' '}
              commission to <strong>{payTarget.referrerName}</strong> ({payTarget.referrerEmail})
              for <strong>{payTarget.referredBusinessName}</strong>. This records the payout only—no
              automatic payment is processed.
            </p>
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="pay-method-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Payment Method (optional)
                </label>
                <input
                  id="pay-method-input"
                  type="text"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  placeholder="e.g. Zelle, Cash App, Bank Transfer, Check"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="pay-ref-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Transaction Reference (optional)
                </label>
                <input
                  id="pay-ref-input"
                  type="text"
                  value={transactionReference}
                  onChange={(e) => setTransactionReference(e.target.value)}
                  placeholder="e.g. ZEL-982341"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={processingAction}
                onClick={() => setPayTarget(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingAction}
                onClick={handleConfirmPay}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
              >
                {processingAction ? <Loader2 size={14} className="animate-spin" /> : null}
                Mark {formatCurrency(getEffectiveCommission(payTarget))} Paid
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastBanner toast={toast} onDismiss={dismissToast} />
    </>
  );
}

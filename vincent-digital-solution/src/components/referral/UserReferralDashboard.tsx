import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  XCircle,
  DollarSign,
} from 'lucide-react';
import { subscribeToUserReferralViews } from '../../services/referralService';
import type { ProjectStatus, ReferralViewItem, UserProfile } from '../../types/referral';
import {
  formatCurrency,
  formatFirebaseError,
  formatProjectStatus,
  formatTimestamp,
  getEffectiveCommission,
  isLegacyFlatRewardRecord,
  roundCurrency,
} from '../../utils/referralUtils';

interface UserReferralDashboardProps {
  uid: string;
  isVerified: boolean;
  profile: UserProfile | null;
  onCopyCode: () => void;
  copied: boolean;
}

export default function UserReferralDashboard({
  uid,
  isVerified,
  profile,
  onCopyCode,
  copied,
}: UserReferralDashboardProps) {
  const [items, setItems] = useState<ReferralViewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid || !isVerified) {
      setItems([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    const unsubscribe = subscribeToUserReferralViews(
      uid,
      (nextItems) => {
        setItems(nextItems);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setLoading(false);
        setError(formatFirebaseError(err));
      }
    );

    return () => unsubscribe();
  }, [uid, isVerified]);

  const metrics = useMemo(() => {
    const total = items.length;
    const pending = items.filter((i) => i.status === 'pending').length;
    const approvedItems = items.filter((i) => i.status === 'approved');
    const approved = approvedItems.length;
    const rejected = items.filter((i) => i.status === 'rejected').length;

    const totalCommissionEarned = roundCurrency(
      approvedItems.reduce((sum, i) => sum + getEffectiveCommission(i), 0)
    );
    const totalCommissionPaid = roundCurrency(
      approvedItems
        .filter((i) => i.paymentStatus === 'paid')
        .reduce((sum, i) => sum + getEffectiveCommission(i), 0)
    );
    const outstandingCommission = roundCurrency(
      Math.max(0, totalCommissionEarned - totalCommissionPaid)
    );

    return {
      total,
      pending,
      approved,
      rejected,
      totalCommissionEarned,
      totalCommissionPaid,
      outstandingCommission,
    };
  }, [items]);

  const renderProjectStatus = (status?: ProjectStatus, isLegacy = false) => {
    if (isLegacy && !status) {
      return <span className="text-xs font-medium text-slate-500">Legacy record</span>;
    }
    if (status === 'completed') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
          <CheckCircle2 size={14} aria-hidden="true" />
          Completed
        </span>
      );
    }
    if (status === 'in_progress') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
          <Clock size={14} aria-hidden="true" />
          In Progress
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
        <Clock size={14} aria-hidden="true" />
        {formatProjectStatus(status)}
      </span>
    );
  };

  const renderStatus = (status: ReferralViewItem['status']) => {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
          <CheckCircle2 size={14} aria-hidden="true" />
          Approved
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700">
          <XCircle size={14} aria-hidden="true" />
          Cancelled
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700">
        <Clock size={14} aria-hidden="true" />
        Pending
      </span>
    );
  };

  const renderPaymentStatus = (item: ReferralViewItem) => {
    if (item.status === 'rejected' || item.paymentStatus === 'not_eligible') {
      return <span className="text-xs font-medium text-slate-500">Not eligible</span>;
    }
    if (item.paymentStatus === 'paid') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
          <DollarSign size={14} aria-hidden="true" />
          Paid
        </span>
      );
    }
    return <span className="text-xs font-semibold text-amber-700">Pending</span>;
  };

  return (
    <section aria-labelledby="user-dashboard-heading" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h2
            id="user-dashboard-heading"
            className="text-2xl md:text-3xl font-display font-bold text-blue-950"
          >
            Your Referral Dashboard
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Live tracking of every business registered under your referral code and your 10%
            commissions.
          </p>
        </div>
        {profile?.referralCode && (
          <button
            type="button"
            onClick={onCopyCode}
            className="inline-flex items-center gap-2 self-start sm:self-auto rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-blue-950 hover:border-blue-950 transition-colors cursor-pointer"
          >
            <span className="text-slate-500">Code:</span>
            <span className="font-mono font-bold tracking-wider">{profile.referralCode}</span>
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
          </button>
        )}
      </div>

      {/* Overview Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Total Referrals</p>
          <p className="mt-2 font-mono tabular-nums text-2xl md:text-3xl font-bold text-blue-950">
            {metrics.total}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {metrics.pending} pending · {metrics.approved} approved · {metrics.rejected} rejected
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Total Commission Earned</p>
          <p className="mt-2 font-mono tabular-nums text-2xl md:text-3xl font-bold text-emerald-700">
            {formatCurrency(metrics.totalCommissionEarned)}
          </p>
          <p className="mt-1 text-xs text-slate-500">10% of approved project prices</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Total Commission Paid</p>
          <p className="mt-2 font-mono tabular-nums text-2xl md:text-3xl font-bold text-blue-950">
            {formatCurrency(metrics.totalCommissionPaid)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Disbursed by administrator</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-500">Outstanding Commission</p>
          <p className="mt-2 font-mono tabular-nums text-2xl md:text-3xl font-bold text-orange-600">
            {formatCurrency(metrics.outstandingCommission)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Approved &amp; awaiting payout</p>
        </div>
      </div>

      {/* Referral Count Breakdown Row */}
      <div className="bg-white rounded-2xl border border-slate-200 px-6 py-4 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-slate-500">Pending Referrals:</span>
          <span className="font-mono tabular-nums font-bold text-amber-700">{metrics.pending}</span>
        </div>
        <span className="text-slate-200 hidden sm:inline" aria-hidden="true">
          |
        </span>
        <div className="flex items-center gap-2">
          <span className="text-slate-500">Approved Referrals:</span>
          <span className="font-mono tabular-nums font-bold text-emerald-700">
            {metrics.approved}
          </span>
        </div>
        <span className="text-slate-200 hidden sm:inline" aria-hidden="true">
          |
        </span>
        <div className="flex items-center gap-2">
          <span className="text-slate-500">Rejected Referrals:</span>
          <span className="font-mono tabular-nums font-bold text-red-700">{metrics.rejected}</span>
        </div>
        <span className="text-slate-200 hidden sm:inline" aria-hidden="true">
          |
        </span>
        <div className="flex items-center gap-2">
          <span className="text-slate-500">Commission Rate:</span>
          <span className="font-mono tabular-nums font-bold text-blue-950">10%</span>
        </div>
      </div>

      {/* Referral History Table */}
      <div className="bg-white rounded-[2rem] border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-lg font-display font-bold text-blue-950">Referral History</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Commissions are 10% of the original project price and are approved after the website
              project is completed and the client pays in full. Private contact details are never
              displayed.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {items.length} {items.length === 1 ? 'record' : 'records'}
          </span>
        </div>

        {!isVerified ? (
          <div className="p-8 text-center">
            <AlertCircle size={28} className="mx-auto text-amber-600 mb-3" />
            <p className="text-base font-semibold text-slate-900">
              Verify your email to view your referral history
            </p>
            <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
              For your account security, referral records become visible immediately after you
              verify your email address and refresh your status above.
            </p>
          </div>
        ) : loading ? (
          <div className="p-6 space-y-3" aria-busy="true">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-11 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 text-center">
            <AlertCircle size={28} className="mx-auto text-red-600 mb-3" />
            <p className="text-sm font-semibold text-red-800">{error}</p>
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-base font-bold text-blue-950">No referrals registered yet</p>
            <p className="text-sm text-slate-600 mt-1.5 max-w-lg mx-auto">
              Share your personal referral code with business owners who need a website. They save
              5% on their project, and you earn 10% of the original project price once completed and
              paid.
            </p>
            {profile?.referralCode && (
              <button
                type="button"
                onClick={onCopyCode}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 transition-colors cursor-pointer"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? 'Code Copied' : `Copy Code (${profile.referralCode})`}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3.5 px-6">Business Name</th>
                  <th className="py-3.5 px-4 text-right">Original Project Price</th>
                  <th className="py-3.5 px-4 text-right">Your Commission</th>
                  <th className="py-3.5 px-4">Project Status</th>
                  <th className="py-3.5 px-4">Referral Status</th>
                  <th className="py-3.5 px-6 text-right">Commission Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {items.map((item) => {
                  const isLegacy = isLegacyFlatRewardRecord(item);
                  const commission = getEffectiveCommission(item);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-6">
                        <p className="font-semibold text-slate-900">{item.businessName}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Referred {formatTimestamp(item.createdAt)}
                        </p>
                        {item.status === 'rejected' && item.rejectionReason && (
                          <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900 max-w-md">
                            <span className="font-bold text-red-800">Cancellation reason: </span>
                            <span className="whitespace-pre-wrap">{item.rejectionReason}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {isLegacy ? (
                          <span className="text-xs font-sans text-slate-400">Legacy flat rate</span>
                        ) : (
                          formatCurrency(item.originalProjectPrice || 0)
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        {formatCurrency(commission)}
                        {!isLegacy && item.status !== 'rejected' && (
                          <span className="block text-[11px] font-sans font-normal text-slate-400">
                            10% commission
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {renderProjectStatus(item.projectStatus, isLegacy)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {renderStatus(item.status)}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        {renderPaymentStatus(item)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import {
  migrateLegacyUserReferralCode,
  syncHistoricalReferralCodesForUser,
} from '../../services/referralService';
import type { UserProfile } from '../../types/referral';
import {
  formatFirebaseError,
  isLegacyReferralCode,
  isValidShortReferralCode,
} from '../../utils/referralUtils';

interface AdminLegacyMigrationPanelProps {
  users: UserProfile[];
  loading: boolean;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export default function AdminLegacyMigrationPanel({
  users,
  loading,
  onNotify,
}: AdminLegacyMigrationPanelProps) {
  const [migratingUid, setMigratingUid] = useState<string | null>(null);
  const [syncingUid, setSyncingUid] = useState<string | null>(null);
  const [confirmUser, setConfirmUser] = useState<UserProfile | null>(null);

  const { legacyUsers, shortCodeUsers } = useMemo(() => {
    const legacy: UserProfile[] = [];
    const standard: UserProfile[] = [];
    for (const u of users) {
      if (isLegacyReferralCode(u.referralCode, u.uid)) {
        legacy.push(u);
      } else {
        standard.push(u);
      }
    }
    return { legacyUsers: legacy, shortCodeUsers: standard };
  }, [users]);

  const handleConfirmMigration = async () => {
    if (!confirmUser) return;
    setMigratingUid(confirmUser.uid);
    try {
      const { oldCode, newCode } = await migrateLegacyUserReferralCode(confirmUser);
      onNotify(
        'success',
        `Migrated ${confirmUser.fullName || confirmUser.email} from legacy code to ${newCode}. Old code mapping (${oldCode}) was preserved.`
      );
      setConfirmUser(null);
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setMigratingUid(null);
    }
  };

  const handleSyncHistorical = async (u: UserProfile) => {
    if (!u.legacyReferralCode || !isValidShortReferralCode(u.referralCode)) return;
    setSyncingUid(u.uid);
    try {
      const count = await syncHistoricalReferralCodesForUser(
        u.uid,
        u.legacyReferralCode,
        u.referralCode
      );
      if (count === 0) {
        onNotify('info', 'All existing referral records for this member already use their current code.');
      } else {
        onNotify(
          'success',
          `Synced ${count} historical referral ${count === 1 ? 'record' : 'records'} to ${u.referralCode} while preserving all statuses and rewards.`
        );
      }
    } catch (err) {
      onNotify('error', formatFirebaseError(err));
    } finally {
      setSyncingUid(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Legacy Accounts Section */}
      <div className="bg-white rounded-[2rem] border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-6 md:p-8 border-b border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-xl font-display font-bold text-blue-950">
                Controlled Legacy Referral Code Migration
              </h2>
              <p className="text-sm text-slate-600 mt-1 max-w-3xl">
                Safely upgrade older accounts whose referral code is a Firebase UID into permanent
                6-character codes (e.g. <span className="font-mono">MV4821</span>). Existing accounts
                with valid short codes are never overwritten, and legacy code mappings are preserved
                to protect historical referrals.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-slate-600 shrink-0 tabular-nums">
              {legacyUsers.length} legacy · {shortCodeUsers.length} standard
            </span>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading member accounts...</div>
        ) : legacyUsers.length === 0 ? (
          <div className="p-8 text-center">
            <CheckCircle2 size={28} className="mx-auto text-emerald-600 mb-2" />
            <p className="text-sm font-bold text-blue-950">
              All member accounts use valid short referral codes
            </p>
            <p className="text-xs text-slate-500 mt-1">
              No UID-based legacy referral codes require migration right now.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3.5 px-6">Member</th>
                  <th className="py-3.5 px-4">Profile Status</th>
                  <th className="py-3.5 px-4">Current Legacy Code</th>
                  <th className="py-3.5 px-6 text-right">Migration Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {legacyUsers.map((u) => {
                  const hasNames = Boolean(u.firstName?.trim() && u.lastName?.trim());
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="py-4 px-6">
                        <p className="font-semibold text-slate-900">
                          {u.fullName || 'Unnamed user'}
                        </p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-4 px-4">
                        {hasNames ? (
                          <span className="text-xs font-semibold text-emerald-700">
                            Ready ({u.firstName} {u.lastName})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                            <AlertTriangle size={14} />
                            Needs First &amp; Last Name
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs text-slate-600 break-all max-w-[220px]">
                        {u.referralCode || u.uid}
                      </td>
                      <td className="py-4 px-6 text-right">
                        {hasNames ? (
                          <button
                            type="button"
                            disabled={migratingUid === u.uid}
                            onClick={() => setConfirmUser(u)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-950 px-4 py-2 text-xs font-bold text-white hover:bg-blue-900 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {migratingUid === u.uid ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <ArrowRight size={14} />
                            )}
                            Migrate Code
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500">
                            Waiting for user to confirm names
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Standard / Previously Migrated Accounts */}
      <div className="bg-white rounded-[2rem] border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-6 py-5 border-b border-slate-100">
          <h3 className="text-base font-display font-bold text-blue-950">
            Accounts with Standard Short Codes ({shortCodeUsers.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Protected from accidental code replacement. Recently migrated accounts can optionally
            sync historical referral display codes without altering statuses or rewards.
          </p>
        </div>

        {shortCodeUsers.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No standard short-code users yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-6">Member</th>
                  <th className="py-3 px-4">Country</th>
                  <th className="py-3 px-4">Active Code</th>
                  <th className="py-3 px-6 text-right">Historical Sync</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {shortCodeUsers.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-6">
                      <p className="font-semibold text-slate-900">
                        {u.fullName || `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Member'}
                      </p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 text-xs">
                      {u.country || '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono font-bold text-blue-950">{u.referralCode}</span>
                      {u.legacyReferralCode && (
                        <p className="text-[11px] text-slate-400 font-mono truncate max-w-[180px]">
                          Legacy preserved: {u.legacyReferralCode}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      {u.legacyReferralCode ? (
                        <button
                          type="button"
                          disabled={syncingUid === u.uid}
                          onClick={() => handleSyncHistorical(u)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-950 hover:border-blue-950 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          <RefreshCw
                            size={13}
                            className={syncingUid === u.uid ? 'animate-spin' : ''}
                          />
                          Sync Historical Referrals
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Protected</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Dialog */}
      {confirmUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <ShieldAlert size={22} className="text-orange-600 mt-0.5 shrink-0" />
              <div>
                <h4 className="text-lg font-display font-bold text-blue-950">
                  Confirm Controlled Code Migration
                </h4>
                <p className="text-sm text-slate-600 mt-1">
                  This will generate a permanent unique 6-character code using{' '}
                  <strong>
                    {confirmUser.firstName} {confirmUser.lastName}
                  </strong>
                  &apos;s initials and preserve their old UID mapping in{' '}
                  <span className="font-mono text-xs">referralCodes</span> so no referral history is
                  lost.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
              <p>
                <span className="text-slate-500">Account:</span>{' '}
                <strong className="text-slate-900">{confirmUser.email}</strong>
              </p>
              <p className="break-all">
                <span className="text-slate-500">Current Legacy Code:</span>{' '}
                <span className="font-mono text-slate-800">{confirmUser.referralCode}</span>
              </p>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={Boolean(migratingUid)}
                onClick={() => setConfirmUser(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(migratingUid)}
                onClick={handleConfirmMigration}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-900 disabled:opacity-50 cursor-pointer"
              >
                {migratingUid ? <Loader2 size={14} className="animate-spin" /> : null}
                Generate Short Code
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

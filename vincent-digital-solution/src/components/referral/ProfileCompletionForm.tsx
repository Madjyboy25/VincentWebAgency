import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, MailCheck, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { COUNTRIES, formatFirebaseError, isLegacyReferralCode } from '../../utils/referralUtils';

interface ProfileCompletionFormProps {
  mode: 'complete' | 'edit';
  onSaved?: () => void;
  onCancel?: () => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export default function ProfileCompletionForm({
  mode,
  onSaved,
  onCancel,
  onNotify,
}: ProfileCompletionFormProps) {
  const { user, profile, isVerified, saveProfile, resendVerificationEmail, refreshAuthStatus } =
    useAuth();

  // Never guess how to split an existing fullName value: let the user explicitly enter First & Last Name.
  const [firstName, setFirstName] = useState(profile?.firstName || '');
  const [lastName, setLastName] = useState(profile?.lastName || '');
  const [country, setCountry] = useState(profile?.country || 'United States');
  const [saving, setSaving] = useState(false);
  const [refreshingVerification, setRefreshingVerification] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFirstName(profile?.firstName || '');
    setLastName(profile?.lastName || '');
    setCountry(profile?.country || 'United States');
  }, [profile?.firstName, profile?.lastName, profile?.country]);

  const countryOptions =
    country && !COUNTRIES.includes(country) ? [country, ...COUNTRIES] : COUNTRIES;

  const hasLegacyCode = isLegacyReferralCode(profile?.referralCode, user?.uid);

  const handleResendVerification = async () => {
    setResendingEmail(true);
    setError(null);
    try {
      await resendVerificationEmail();
      onNotify('success', 'Verification email sent. Please check your inbox and spam folder.');
    } catch (err) {
      setError(formatFirebaseError(err));
    } finally {
      setResendingEmail(false);
    }
  };

  const handleRefreshVerification = async () => {
    setRefreshingVerification(true);
    setError(null);
    try {
      const verified = await refreshAuthStatus();
      if (verified) {
        onNotify('success', 'Email verified! You can now save your profile.');
      } else {
        onNotify('info', 'Email is not verified yet. Please click the link in your inbox first.');
      }
    } catch (err) {
      setError(formatFirebaseError(err));
    } finally {
      setRefreshingVerification(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!firstName.trim() || !lastName.trim()) {
      setError('Please enter both your First Name and Last Name.');
      return;
    }
    if (!country.trim()) {
      setError('Please select your Country of Residence.');
      return;
    }

    setSaving(true);
    try {
      await saveProfile({ firstName, lastName, country });
      onNotify(
        'success',
        mode === 'complete'
          ? 'Profile completed successfully. Your referral account is up to date.'
          : 'Profile updated successfully. Your referral code remains unchanged.'
      );
      onSaved?.();
    } catch (err) {
      const msg = formatFirebaseError(err);
      setError(msg);
      onNotify('error', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-[2rem] border border-slate-200 p-6 md:p-8 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <h3 className="text-xl md:text-2xl font-display font-bold text-blue-950">
            {mode === 'complete' ? 'Complete Your Member Profile' : 'Edit Your Profile'}
          </h3>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            {mode === 'complete'
              ? 'Please confirm your separate First Name, Last Name, and Country of Residence. Your existing account, email address, and referral history will be preserved.'
              : 'Update your personal details below. Your permanent referral code will not change when you edit your name or country.'}
          </p>
        </div>
        {profile?.referralCode && (
          <div className="text-xs text-slate-500 shrink-0">
            <span>Permanent Code</span>
            <div className="font-mono font-bold text-blue-950 text-sm mt-0.5 break-all">
              {profile.referralCode}
            </div>
          </div>
        )}
      </div>

      {mode === 'complete' && profile?.fullName && (!profile.firstName || !profile.lastName) && (
        <div className="mt-5 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-700">
          <span className="font-semibold text-slate-900">Existing account name on file:</span>{' '}
          {profile.fullName}. Please enter your preferred First Name and Last Name separately below.
        </div>
      )}

      {profile && !isVerified && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="text-amber-700 mt-0.5 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-amber-950">
                Verify your email address before saving profile updates
              </p>
              <p className="text-xs text-amber-900 mt-1">
                Firestore security rules require a verified email address ({user?.email}) before updating your profile.
              </p>
              <div className="flex flex-wrap gap-2.5 mt-3">
                <button
                  type="button"
                  disabled={resendingEmail}
                  onClick={handleResendVerification}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-950 disabled:opacity-60 cursor-pointer"
                >
                  {resendingEmail ? <Loader2 size={14} className="animate-spin" /> : <MailCheck size={14} />}
                  Resend Verification Email
                </button>
                <button
                  type="button"
                  disabled={refreshingVerification}
                  onClick={handleRefreshVerification}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw size={14} className={refreshingVerification ? 'animate-spin' : ''} />
                  I&apos;ve Verified — Refresh Status
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="profile-first-name"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              First Name <span className="text-orange-600">*</span>
            </label>
            <input
              id="profile-first-name"
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="First Name"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="profile-last-name"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              Last Name <span className="text-orange-600">*</span>
            </label>
            <input
              id="profile-last-name"
              type="text"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Last Name"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="profile-country"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              Country of Residence <span className="text-orange-600">*</span>
            </label>
            <select
              id="profile-country"
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
            >
              {countryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500 mt-1.5">
              Where you currently reside (not nationality or birthplace).
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Account Email (Protected)
            </label>
            <input
              type="email"
              value={profile?.email || user?.email || ''}
              disabled
              className="w-full rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-500 cursor-not-allowed"
            />
            <p className="text-xs text-slate-500 mt-1.5 flex items-center gap-1">
              <ShieldCheck size={13} className="text-slate-400" />
              Email, UID, and referral code are protected by security rules.
            </p>
          </div>
        </div>

        {hasLegacyCode && (
          <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-blue-900 flex items-start gap-2.5">
            <CheckCircle2 size={16} className="text-blue-700 mt-0.5 shrink-0" />
            <span>
              Your account currently uses a legacy referral code. Saving your First Name, Last Name,
              and Country preserves your existing code safely until an administrator migrates it to
              the new 6-character format.
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving || (Boolean(profile) && !isVerified)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-950 px-6 py-3 text-sm font-bold text-white hover:bg-blue-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Saving Profile...
              </>
            ) : (
              <>
                <Save size={16} />
                {mode === 'complete' ? 'Save & Complete Profile' : 'Save Changes'}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

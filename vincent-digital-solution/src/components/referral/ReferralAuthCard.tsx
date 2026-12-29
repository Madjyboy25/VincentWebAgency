import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Maximize2,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { COUNTRIES, formatFirebaseError } from '../../utils/referralUtils';
import ReferralTermsContent from './ReferralTermsContent';

type AuthMode = 'signin' | 'signup' | 'reset';

interface ReferralAuthCardProps {
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
  defaultMode?: 'signin' | 'signup';
}

export default function ReferralAuthCard({
  onNotify,
  defaultMode = 'signup',
}: ReferralAuthCardProps) {
  const { signIn, signUp, sendResetPassword } = useAuth();
  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('United States');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'reset') {
      if (!email.trim()) {
        setError('Please enter your account email address.');
        return;
      }
      setSubmitting(true);
      try {
        await sendResetPassword(email);
        onNotify('success', 'Password reset email sent. Please check your inbox.');
        setMode('signin');
      } catch (err) {
        setError(formatFirebaseError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'signin') {
      if (!email.trim() || !password) {
        setError('Please enter both your email address and password.');
        return;
      }
      setSubmitting(true);
      try {
        await signIn(email, password);
        onNotify('success', 'Signed in successfully.');
      } catch (err) {
        setError(formatFirebaseError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Signup
    if (!firstName.trim() || !lastName.trim()) {
      setError('Please enter both your First Name and Last Name.');
      return;
    }
    if (!email.trim()) {
      setError('Please enter your Email Address.');
      return;
    }
    if (!country.trim()) {
      setError('Please select your Country of Residence.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError(
        'Please read and accept the Vincent Web Agency Referral Program Terms & Conditions before creating an account.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await signUp({
        firstName,
        lastName,
        email,
        password,
        country,
      });
      onNotify(
        'success',
        'Account created and your unique referral code is ready! Please check your email to verify your address.'
      );
    } catch (err) {
      setError(formatFirebaseError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-[2rem] border border-slate-200 p-6 md:p-8 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-100">
        <div>
          <h2 className="text-2xl font-display font-bold text-blue-950">
            {mode === 'signup'
              ? 'Join the Referral Program'
              : mode === 'signin'
                ? 'Sign In to Your Referral Account'
                : 'Reset Your Password'}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            {mode === 'signup'
              ? 'Create your member profile to receive a permanent unique referral code.'
              : mode === 'signin'
                ? 'Access your referral code, referral status updates, and 10% commission balance.'
                : 'Enter the email associated with your account and we will send a reset link.'}
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl shrink-0 self-start">
          <button
            type="button"
            onClick={() => switchMode('signup')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'signup'
                ? 'bg-white text-blue-950 shadow-sm'
                : 'text-slate-600 hover:text-blue-950'
            }`}
          >
            <UserPlus size={14} />
            Register
          </button>
          <button
            type="button"
            onClick={() => switchMode('signin')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'signin' || mode === 'reset'
                ? 'bg-white text-blue-950 shadow-sm'
                : 'text-slate-600 hover:text-blue-950'
            }`}
          >
            <LogIn size={14} />
            Sign In
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        {mode === 'signup' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ref-first-name"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                First Name <span className="text-orange-600">*</span>
              </label>
              <input
                id="ref-first-name"
                type="text"
                autoComplete="given-name"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. Marcelin"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="ref-last-name"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Last Name <span className="text-orange-600">*</span>
              </label>
              <input
                id="ref-last-name"
                type="text"
                autoComplete="family-name"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g. Vincent"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
              />
            </div>
          </div>
        )}

        <div>
          <label htmlFor="ref-email" className="block text-sm font-semibold text-slate-800 mb-1.5">
            Email Address <span className="text-orange-600">*</span>
          </label>
          <div className="relative">
            <Mail
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              id="ref-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
            />
          </div>
        </div>

        {mode === 'signup' && (
          <div>
            <label
              htmlFor="ref-country"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              Country of Residence <span className="text-orange-600">*</span>
            </label>
            <select
              id="ref-country"
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500 mt-1.5">
              Select the country where you currently live (not nationality or birthplace).
            </p>
          </div>
        )}

        {mode !== 'reset' && (
          <div className={mode === 'signup' ? 'grid gap-4 sm:grid-cols-2' : ''}>
            <div>
              <label
                htmlFor="ref-password"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Password <span className="text-orange-600">*</span>
              </label>
              <div className="relative">
                <Lock
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  id="ref-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'Minimum 6 characters' : 'Enter your password'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="ref-confirm-password"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Confirm Password <span className="text-orange-600">*</span>
                </label>
                <input
                  id="ref-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
                />
              </div>
            )}
          </div>
        )}

        {mode === 'signup' && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-blue-950 font-bold text-sm">
                <FileText size={16} className="text-orange-600 shrink-0" />
                <span>Referral Program Terms &amp; Conditions</span>
              </div>
              <button
                type="button"
                onClick={() => setShowTermsModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-950 hover:underline cursor-pointer"
              >
                <Maximize2 size={13} />
                Read Full Screen
              </button>
            </div>

            <div
              tabIndex={0}
              aria-label="Vincent Web Agency Referral Program Terms and Conditions"
              className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-inner focus:outline-none focus:ring-2 focus:ring-blue-950/20"
            >
              <ReferralTermsContent />
            </div>

            <label
              htmlFor="ref-accept-terms"
              className="flex items-start gap-3 cursor-pointer select-none pt-1"
            >
              <input
                id="ref-accept-terms"
                type="checkbox"
                required
                checked={acceptedTerms}
                onChange={(e) => {
                  setAcceptedTerms(e.target.checked);
                  if (e.target.checked && error?.includes('Terms & Conditions')) {
                    setError(null);
                  }
                }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500 cursor-pointer shrink-0"
              />
              <span className="text-xs sm:text-sm text-slate-700 leading-snug">
                I have read, understood, and agree to the{' '}
                <button
                  type="button"
                  onClick={() => setShowTermsModal(true)}
                  className="font-semibold text-blue-950 underline hover:text-orange-600 cursor-pointer"
                >
                  Vincent Web Agency – Referral Program Terms &amp; Conditions
                </button>
                . <span className="text-orange-600 font-bold">*</span>
              </span>
            </label>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2">
          {mode === 'signin' ? (
            <button
              type="button"
              onClick={() => switchMode('reset')}
              className="text-sm font-medium text-blue-700 hover:text-blue-950 hover:underline self-start cursor-pointer"
            >
              Forgot your password?
            </button>
          ) : mode === 'reset' ? (
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="text-sm font-medium text-blue-700 hover:text-blue-950 hover:underline self-start cursor-pointer"
            >
              Back to Sign In
            </button>
          ) : (
            <p className="text-xs text-slate-500">
              Existing Vincent Web Agency member?{' '}
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                Sign in instead
              </button>
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || (mode === 'signup' && !acceptedTerms)}
            title={
              mode === 'signup' && !acceptedTerms
                ? 'Please accept the Referral Program Terms & Conditions to create your account'
                : undefined
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                {mode === 'signup'
                  ? 'Creating Account...'
                  : mode === 'signin'
                    ? 'Signing In...'
                    : 'Sending Link...'}
              </>
            ) : (
              <>
                {mode === 'signup'
                  ? 'Create Account & Get My Code'
                  : mode === 'signin'
                    ? 'Sign In'
                    : 'Send Reset Email'}
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </div>
      </form>

      {/* Full-Screen Terms & Conditions Modal */}
      {showTermsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="terms-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-100">
              <h3
                id="terms-modal-title"
                className="text-base sm:text-lg font-display font-bold text-blue-950 flex items-center gap-2"
              >
                <FileText size={18} className="text-orange-600 shrink-0" />
                Referral Program Terms &amp; Conditions
              </h3>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                aria-label="Close Terms and Conditions"
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              <ReferralTermsContent />
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setAcceptedTerms(true);
                  if (error?.includes('Terms & Conditions')) {
                    setError(null);
                  }
                  setShowTermsModal(false);
                }}
                className="rounded-xl bg-orange-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-orange-600 transition-colors cursor-pointer"
              >
                I Accept These Terms
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

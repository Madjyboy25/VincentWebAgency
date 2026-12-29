import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  LayoutDashboard,
  Loader2,
  LogOut,
  MailCheck,
  RefreshCw,
  Shield,
  UserCog,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PageSeo } from '../../seo/PageSeo';
import { formatFirebaseError, isLegacyReferralCode } from '../../utils/referralUtils';
import ProfileCompletionForm from './ProfileCompletionForm';
import ReferralAuthCard from './ReferralAuthCard';
import ToastBanner, { type ToastMessage, type ToastTone } from './ToastBanner';
import UserReferralDashboard from './UserReferralDashboard';

type MemberTab = 'overview' | 'profile' | 'guide';

export default function MemberReferralDashboardPage() {
  const {
    user,
    profile,
    authLoading,
    profileLoading,
    profileError,
    isAdmin,
    isVerified,
    profileComplete,
    signOutUser,
    resendVerificationEmail,
    refreshAuthStatus,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<MemberTab>('overview');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [copied, setCopied] = useState(false);
  const [resending, setResending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const notify = useCallback((tone: ToastTone, text: string) => {
    setToast({ id: Date.now(), tone, text });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const handleCopyCode = async () => {
    const code = profile?.referralCode;
    if (!code) return;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(code);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = code;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      notify('success', 'Your referral code has been copied.');
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      notify('error', 'Could not copy automatically. Please highlight and copy your code.');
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

  const handleResendVerification = async () => {
    setResending(true);
    try {
      await resendVerificationEmail();
      notify('success', 'Verification email sent. Please check your inbox.');
    } catch (err) {
      notify('error', formatFirebaseError(err));
    } finally {
      setResending(false);
    }
  };

  const handleRefreshVerification = async () => {
    setRefreshing(true);
    try {
      const verified = await refreshAuthStatus();
      if (verified) {
        notify('success', 'Email verified successfully!');
      } else {
        notify('info', 'Your email is not verified yet. Please click the verification link in your inbox.');
      }
    } catch (err) {
      notify('error', formatFirebaseError(err));
    } finally {
      setRefreshing(false);
    }
  };

  const hasLegacyCode = isLegacyReferralCode(profile?.referralCode, user?.uid);
  const initials = `${profile?.firstName?.[0] || profile?.fullName?.[0] || user?.email?.[0] || 'U'}${profile?.lastName?.[0] || ''}`.toUpperCase();

  return (
    <>
      <PageSeo
        title="Member Referral Dashboard | Vincent Web Agency"
        description="Track your Vincent Web Agency referrals, personal referral code, project status, and 10% commission balance in real time."
        noIndex
      />

      <div className="max-w-7xl mx-auto pb-12">
        {authLoading ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-14 flex items-center justify-center gap-3 text-slate-600">
            <Loader2 size={20} className="animate-spin text-blue-950" />
            <span className="text-sm font-medium">Loading your referral dashboard...</span>
          </div>
        ) : !user ? (
          <div className="max-w-2xl mx-auto space-y-5">
            <Link
              to="/referral-program"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-950"
            >
              <ArrowLeft size={14} />
              Back to Referral Program Overview
            </Link>
            <ReferralAuthCard onNotify={notify} defaultMode="signin" />
          </div>
        ) : !isVerified ? (
          <div className="max-w-xl mx-auto space-y-5">
            <Link
              to="/referral-program"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-950"
            >
              <ArrowLeft size={14} />
              Back to Referral Program Overview
            </Link>

            <div className="bg-white rounded-[2rem] border border-slate-200 p-8 md:p-10 shadow-sm text-center space-y-6">
              <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <MailCheck size={28} />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-600">
                  Email Verification Required
                </p>
                <h1 className="text-2xl md:text-3xl font-display font-extrabold text-blue-950">
                  Verify Your Email to Access Your Dashboard
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
                  We sent a verification link to{' '}
                  <strong className="text-slate-900">{user.email}</strong>. Please open your email
                  and click the link to unlock your referral code, profile settings, and live
                  referral dashboard.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-left text-xs text-slate-600 space-y-1.5">
                <p className="font-semibold text-slate-800">Didn&apos;t see the email?</p>
                <p>
                  Check your spam or promotions folder, or request a fresh verification link below.
                  Once you click the link, come back here and click{' '}
                  <strong>I&apos;ve Verified — Continue</strong>.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={refreshing}
                  onClick={handleRefreshVerification}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-orange-600 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
                  {refreshing ? 'Checking Status...' : "I've Verified — Continue"}
                </button>

                <button
                  type="button"
                  disabled={resending}
                  onClick={handleResendVerification}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-blue-950 hover:border-blue-950 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {resending ? <Loader2 size={16} className="animate-spin" /> : <MailCheck size={16} />}
                  Resend Verification Email
                </button>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Signed in as {user.email}</span>
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={handleLogOut}
                  className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-red-700 cursor-pointer"
                >
                  <LogOut size={14} />
                  Log Out
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[260px_1fr] items-start">
            {/* Left Workspace Sidebar */}
            <aside className="bg-white rounded-3xl border border-slate-200 p-5 lg:sticky lg:top-24 space-y-6">
              {/* Member Identity */}
              <div className="flex items-center gap-3 pb-5 border-b border-slate-100">
                <div className="w-11 h-11 rounded-xl bg-blue-950 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-blue-950 truncate">
                    {profile?.fullName || user.displayName || 'Referral Member'}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{profile?.email || user.email}</p>
                </div>
              </div>

              {/* Compact Referral Code Module in Sidebar */}
              {!profileLoading && profile?.referralCode && (
                <div className="rounded-2xl bg-blue-950 text-white p-4 space-y-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-orange-400">
                      YOUR REFERRAL CODE
                    </p>
                    <p className="mt-1 font-mono text-xl font-extrabold tracking-widest break-all">
                      {profile.referralCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-orange-600 transition-colors cursor-pointer"
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? 'Copied!' : 'Copy Code'}
                  </button>
                </div>
              )}

              {/* Sidebar Navigation */}
              <nav aria-label="Dashboard sections" className="space-y-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'overview'
                      ? 'bg-blue-950 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-blue-950'
                  }`}
                >
                  <LayoutDashboard size={16} />
                  Overview &amp; Referrals
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'profile'
                      ? 'bg-blue-950 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-blue-950'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <UserCog size={16} />
                    My Profile
                  </span>
                  {!profileLoading && !profileComplete && (
                    <span className="text-[11px] font-bold text-orange-500">Action</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('guide')}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'guide'
                      ? 'bg-blue-950 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-blue-950'
                  }`}
                >
                  <BookOpen size={16} />
                  Program Rules
                </button>
              </nav>

              {/* Secondary Links & Log Out */}
              <div className="pt-4 border-t border-slate-100 space-y-2">
                {isAdmin && (
                  <Link
                    to="/admin/referrals"
                    className="w-full inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs font-bold text-blue-950 hover:bg-slate-200 transition-colors"
                  >
                    <Shield size={14} className="text-orange-600" />
                    Admin Dashboard
                  </Link>
                )}

                <Link
                  to="/referral-program"
                  className="w-full inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-500 hover:text-blue-950 hover:bg-slate-50 transition-colors"
                >
                  <ArrowLeft size={14} />
                  Program Overview
                </Link>

                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={handleLogOut}
                  className="w-full inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:border-red-300 hover:text-red-700 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {loggingOut ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />}
                  Log Out
                </button>
              </div>
            </aside>

            {/* Main Dashboard Workspace Viewport */}
            <div className="min-w-0 space-y-6">
              {/* Contextual Dashboard Top Bar */}
              <header className="bg-white rounded-3xl border border-slate-200 px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Referral Program /{' '}
                    <span className="text-blue-950 font-semibold">
                      {activeTab === 'overview'
                        ? 'Member Dashboard'
                        : activeTab === 'profile'
                          ? 'Profile Settings'
                          : 'Program Rules'}
                    </span>
                  </p>
                  <h1 className="text-2xl font-display font-extrabold text-blue-950 mt-0.5">
                    {activeTab === 'overview'
                      ? `Welcome back${profile?.firstName ? `, ${profile.firstName}` : ''}`
                      : activeTab === 'profile'
                        ? 'Member Profile Settings'
                        : 'Referral Program Guide & Policy'}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {profile?.referralCode && (
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-2 rounded-xl bg-blue-950 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-900 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {copied ? 'Code Copied' : `Copy ${profile.referralCode}`}
                    </button>
                  )}
                </div>
              </header>

              {profileError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-800"
                >
                  {profileError}
                </div>
              )}

              {/* Legacy Profile Completion Prompt (visible until completed) */}
              {!profileLoading && !profileComplete && activeTab !== 'profile' && (
                <ProfileCompletionForm mode="complete" onNotify={notify} />
              )}

              {/* Tab Content */}
              {activeTab === 'overview' && !profileLoading && (
                <>
                  {hasLegacyCode && (
                    <div className="rounded-2xl border border-blue-200 bg-blue-50 px-5 py-3.5 text-xs text-blue-900">
                      <strong>Legacy Referral Code Notice:</strong> Your current code (
                      <span className="font-mono font-semibold">{profile?.referralCode}</span>)
                      remains fully active until an administrator migrates it to the new 6-character
                      format.
                    </div>
                  )}

                  <UserReferralDashboard
                    uid={user.uid}
                    isVerified={isVerified}
                    profile={profile}
                    onCopyCode={handleCopyCode}
                    copied={copied}
                  />
                </>
              )}

              {activeTab === 'profile' && !profileLoading && (
                <ProfileCompletionForm
                  mode={profileComplete ? 'edit' : 'complete'}
                  onSaved={() => setActiveTab('overview')}
                  onCancel={profileComplete ? () => setActiveTab('overview') : undefined}
                  onNotify={notify}
                />
              )}

              {activeTab === 'guide' && (
                <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 space-y-6">
                  <div>
                    <h2 className="text-xl font-display font-bold text-blue-950">
                      How You Earn 10% Commission &amp; Give 5% Off
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      Referred businesses receive 5% off their website development project. Your 10%
                      commission is calculated from the original project price and becomes eligible
                      once the project is completed, the client has paid in full, and our team
                      approves the referral.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 pt-2">
                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5">
                      <p className="font-mono text-xs font-bold text-orange-600">STEP 1</p>
                      <h3 className="mt-1.5 text-base font-display font-bold text-blue-950">
                        Share Your Referral Code
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                        Share your unique referral code ({profile?.referralCode || 'your code'})
                        with a business owner interested in getting a professional website.
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5">
                      <p className="font-mono text-xs font-bold text-orange-600">STEP 2</p>
                      <h3 className="mt-1.5 text-base font-display font-bold text-blue-950">
                        The Business Contacts Us
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                        The business owner contacts Vincent Web Agency and provides your referral
                        code. Our administrator verifies the code and registers the referral.
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5">
                      <p className="font-mono text-xs font-bold text-orange-600">STEP 3</p>
                      <h3 className="mt-1.5 text-base font-display font-bold text-blue-950">
                        The Business Gets 5% Off
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                        The referred business receives a 5% discount on its agreed website
                        development price.
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5">
                      <p className="font-mono text-xs font-bold text-orange-600">STEP 4</p>
                      <h3 className="mt-1.5 text-base font-display font-bold text-blue-950">
                        Complete the Project and Earn 10%
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                        Once the website project is completed and the client has paid the full
                        discounted price, our administrator reviews and approves the referral. You
                        then earn 10% of the original project price, paid manually by our team.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <ToastBanner toast={toast} onDismiss={dismissToast} />
    </>
  );
}

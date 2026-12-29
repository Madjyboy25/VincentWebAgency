import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Copy,
  LayoutDashboard,
  Loader2,
  MailCheck,
  Shield,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PageSeo } from '../../seo/PageSeo';
import ReferralAuthCard from './ReferralAuthCard';
import ToastBanner, { type ToastMessage, type ToastTone } from './ToastBanner';

export default function ReferralProgramPage() {
  const { user, profile, authLoading, profileLoading, isAdmin, isVerified } = useAuth();
  const navigate = useNavigate();

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [copied, setCopied] = useState(false);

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
      notify('error', 'Could not copy to clipboard automatically. Please select and copy your code.');
    }
  };

  const handlePrimaryAction = () => {
    if (user) {
      navigate('/referral-dashboard');
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    document.getElementById('referral-auth-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      <PageSeo
        title="Referral Program | Refer a Business, Give 5% Off, Earn 10% Commission"
        description="Introduce a business to Vincent Web Agency: they save 5% on their website development project and you earn a 10% commission once completed and paid."
        keywords="Vincent Web Agency referral program, website referral commission, earn 10% referral commission, 5% website discount, NJ web design referral"
      />

      <div className="max-w-6xl mx-auto space-y-8 pb-12">
        {/* Hero Section */}
        <section className="rounded-[2.5rem] bg-blue-950 p-8 md:p-12 lg:p-14 text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 h-72 w-72 rounded-full bg-blue-800/30 blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 h-56 w-56 rounded-full bg-orange-500/15 blur-3xl pointer-events-none" />

          <div className="relative z-10 grid gap-8 lg:grid-cols-[1.35fr_0.65fr] lg:items-center">
            <div>
              <p className="text-xs font-bold tracking-wider uppercase text-orange-400 mb-4">
                Vincent Web Agency · Referral Program
              </p>
              <h1
                className="text-3xl sm:text-4xl md:text-5xl font-display font-extrabold leading-tight tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Refer a Business. Help Them Save. Earn 10%.
              </h1>
              <p className="mt-5 text-base md:text-lg text-blue-100 leading-relaxed max-w-2xl">
                Know a business that needs a professional website? Introduce them to Vincent Web
                Agency and everyone benefits. Your referral earns you a 10% commission when the
                project is successfully completed and paid for, while the business you refer
                receives 5% off their website development project.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-950/20 hover:bg-orange-600 transition-colors cursor-pointer"
                >
                  {user ? (
                    isVerified ? (
                      <>
                        <LayoutDashboard size={16} />
                        Go to My Referral Dashboard
                      </>
                    ) : (
                      <>
                        <MailCheck size={16} />
                        Verify Email to Open Dashboard
                      </>
                    )
                  ) : (
                    <>
                      Get Your Referral Code
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>

                {isAdmin && (
                  <Link
                    to="/admin/referrals"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-bold text-white hover:bg-white/20 transition-colors"
                  >
                    <Shield size={16} />
                    Open Admin Dashboard
                  </Link>
                )}
              </div>
            </div>

            {/* Dual Benefit Summary Callout */}
            <div className="rounded-3xl bg-white/10 border border-white/15 p-6 md:p-7 backdrop-blur-sm space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-semibold text-orange-300">Your Commission</p>
                  <p className="mt-1.5 font-mono tabular-nums text-4xl font-extrabold text-white">
                    10%
                  </p>
                  <p className="text-xs font-medium text-blue-100 mt-1">
                    of original project price
                  </p>
                </div>
                <div className="border-l border-white/15 pl-4">
                  <p className="text-xs font-semibold text-orange-300">Client Discount</p>
                  <p className="mt-1.5 font-mono tabular-nums text-4xl font-extrabold text-white">
                    5%
                  </p>
                  <p className="text-xs font-medium text-blue-100 mt-1">
                    off website development
                  </p>
                </div>
              </div>
              <hr className="border-white/15" />
              <p className="text-xs leading-relaxed text-blue-100/90">
                Your 10% commission is always calculated from the original project price—not the
                discounted price—and becomes eligible once the project is completed, the client has
                paid in full, and our administrator approves the referral.
              </p>
            </div>
          </div>
        </section>

        {/* Signed-in Personal Referral Code Spotlight (verified) or Verification Prompt (unverified) */}
        {user && !authLoading && !isVerified && (
          <section
            aria-label="Email Verification Required"
            className="rounded-[2rem] bg-amber-50 border border-amber-200 p-6 md:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <MailCheck size={22} />
              </div>
              <div>
                <p className="text-base font-display font-bold text-amber-950">
                  Verify your email to unlock your referral dashboard
                </p>
                <p className="text-sm text-amber-900 mt-1 max-w-2xl">
                  Please confirm the verification link sent to <strong>{user.email}</strong> before
                  accessing your personal referral code and live referral tracking.
                </p>
              </div>
            </div>
            <Link
              to="/referral-dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-900 px-5 py-3 text-sm font-bold text-white hover:bg-amber-950 transition-colors whitespace-nowrap shrink-0"
            >
              Complete Verification
              <ArrowRight size={16} />
            </Link>
          </section>
        )}

        {user && isVerified && !authLoading && !profileLoading && profile?.referralCode && (
          <section
            aria-label="Your Referral Code"
            className="rounded-[2rem] bg-white border border-slate-200 p-6 md:p-8 shadow-sm"
          >
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-600">
                  YOUR REFERRAL CODE
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <span className="font-mono text-3xl sm:text-4xl font-extrabold tracking-widest text-blue-950 break-all">
                    {profile.referralCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-950 px-5 py-3 text-sm font-bold text-white hover:bg-blue-900 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    {copied ? 'Copied!' : 'Copy Code'}
                  </button>
                </div>
                <p className="mt-3 text-sm text-slate-600 max-w-2xl">
                  Signed in as <strong className="text-slate-900">{profile.fullName || user.email}</strong>. Share this code to give referred businesses 5% off and earn 10% commission tracked live in your Member Dashboard.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
                <Link
                  to="/referral-dashboard"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 py-3.5 text-sm font-bold text-white hover:bg-orange-600 transition-colors whitespace-nowrap"
                >
                  <LayoutDashboard size={16} />
                  Open My Referral Dashboard
                </Link>
                <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
                  <UserCheck size={14} className="text-emerald-600" />
                  Live status &amp; 10% commission tracking
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Two Program Benefits */}
        <section aria-label="Program Benefits" className="grid gap-6 md:grid-cols-2">
          <div className="bg-white rounded-[2rem] border border-slate-200 p-7 md:p-8 shadow-sm flex flex-col justify-between">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-orange-600">
                For You · 10% Commission
              </p>
              <h2 className="mt-2 text-2xl font-display font-bold text-blue-950">
                Earn 10% Commission
              </h2>
              <p className="mt-3 text-sm md:text-base text-slate-600 leading-relaxed">
                Earn 10% of the original website development price for every successful referral.
                Your commission becomes eligible only after the project is completed, the client
                has paid in full, and our team approves the referral.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-baseline justify-between text-xs text-slate-500">
              <span>Example on an $800.00 project</span>
              <span className="font-mono tabular-nums text-base font-extrabold text-emerald-700">
                $80.00 commission
              </span>
            </div>
          </div>

          <div className="bg-white rounded-[2rem] border border-slate-200 p-7 md:p-8 shadow-sm flex flex-col justify-between">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-blue-700">
                For Your Referral · 5% Off
              </p>
              <h2 className="mt-2 text-2xl font-display font-bold text-blue-950">
                Give Your Referral a 5% Discount
              </h2>
              <p className="mt-3 text-sm md:text-base text-slate-600 leading-relaxed">
                The business you refer receives 5% off their website development project. They must
                provide your referral code when contacting Vincent Web Agency so our team can verify
                the referral and apply their discount.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-baseline justify-between text-xs text-slate-500">
              <span>Example on an $800.00 project</span>
              <span className="font-mono tabular-nums text-base font-extrabold text-blue-950">
                $40.00 saved ($760.00 final)
              </span>
            </div>
          </div>
        </section>

        {/* Four Simple Steps */}
        <section
          aria-labelledby="how-it-works-heading"
          className="bg-white rounded-[2rem] border border-slate-200 p-6 md:p-10 shadow-sm"
        >
          <div className="max-w-2xl mb-8">
            <h2
              id="how-it-works-heading"
              className="text-2xl md:text-3xl font-display font-bold text-blue-950"
            >
              How It Works
            </h2>
            <p className="text-sm md:text-base text-slate-600 mt-2">
              Four clear steps from sharing your referral code to earning your 10% commission.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-slate-50/70 border border-slate-100 p-5">
              <p className="font-mono text-xs font-bold text-orange-600">STEP 1</p>
              <h3 className="mt-2 text-base font-display font-bold text-blue-950">
                Step 1 — Share Your Referral Code
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Share your unique referral code with a business owner interested in getting a
                professional website.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50/70 border border-slate-100 p-5">
              <p className="font-mono text-xs font-bold text-orange-600">STEP 2</p>
              <h3 className="mt-2 text-base font-display font-bold text-blue-950">
                Step 2 — The Business Contacts Us
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                The business owner contacts Vincent Web Agency and provides your referral code. Our
                administrator verifies the code and registers the referral.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50/70 border border-slate-100 p-5">
              <p className="font-mono text-xs font-bold text-orange-600">STEP 3</p>
              <h3 className="mt-2 text-base font-display font-bold text-blue-950">
                Step 3 — The Business Gets 5% Off
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                The referred business receives a 5% discount on its agreed website development
                price.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50/70 border border-slate-100 p-5">
              <p className="font-mono text-xs font-bold text-orange-600">STEP 4</p>
              <h3 className="mt-2 text-base font-display font-bold text-blue-950">
                Step 4 — Complete the Project and Earn 10%
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Once the website project is completed and the client has paid the full discounted
                price, our administrator reviews and approves the referral. You then earn 10% of the
                original project price.
              </p>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-600">
            <p>
              <strong className="text-slate-900">Approval &amp; Commission Policy:</strong>{' '}
              Referrals remain <strong>Pending</strong> until both the website project is completed
              and the client has paid the full discounted price. Approved commissions are paid
              manually by our administrator. Self-referrals and duplicate businesses are not
              eligible.
            </p>
            <Link
              to="/contact"
              className="font-semibold text-blue-700 hover:text-blue-950 whitespace-nowrap"
            >
              Questions? Contact us →
            </Link>
          </div>
        </section>

        {/* Sign In / Register Section (only shown when signed out) */}
        {authLoading ? (
          <div className="bg-white rounded-[2rem] border border-slate-200 p-12 flex items-center justify-center gap-3 text-slate-600">
            <Loader2 size={20} className="animate-spin text-blue-950" />
            <span className="text-sm font-medium">Checking your session...</span>
          </div>
        ) : !user ? (
          <div id="referral-auth-section" className="scroll-mt-24">
            <ReferralAuthCard
              onNotify={(tone, text) => {
                notify(tone, text);
                if (tone === 'success' && (text.includes('Signed in') || text.includes('Account created'))) {
                  navigate('/referral-dashboard');
                }
              }}
            />
          </div>
        ) : null}
      </div>

      <ToastBanner toast={toast} onDismiss={dismissToast} />
    </>
  );
}

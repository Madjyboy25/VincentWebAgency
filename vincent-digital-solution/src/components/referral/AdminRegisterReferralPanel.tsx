import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Building2,
  Calculator,
  CheckCircle2,
  Loader2,
  SearchCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  notifyReferrerEmail,
  registerReferral,
  verifyReferralCode,
} from '../../services/referralService';
import type { VerifiedReferrerResult } from '../../types/referral';
import {
  calculateReferralPricing,
  formatCurrency,
  formatFirebaseError,
  parseProjectPriceInput,
} from '../../utils/referralUtils';

interface AdminRegisterReferralPanelProps {
  adminUid: string;
  onRegistered: (referralId: string) => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export default function AdminRegisterReferralPanel({
  adminUid,
  onRegistered,
  onNotify,
}: AdminRegisterReferralPanelProps) {
  const { user } = useAuth();
  const [codeInput, setCodeInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState<VerifiedReferrerResult | null>(null);

  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const parsedOriginalPrice = useMemo(() => parseProjectPriceInput(priceInput), [priceInput]);
  const livePricing = useMemo(
    () => (parsedOriginalPrice ? calculateReferralPricing(parsedOriginalPrice) : null),
    [parsedOriginalPrice]
  );

  const handleVerifyCode = async (e?: FormEvent) => {
    e?.preventDefault();
    setSubmitError(null);
    setVerification(null);

    const trimmed = codeInput.trim();
    if (!trimmed) {
      setVerification({
        valid: false,
        code: '',
        error: 'Please enter a referral code before verifying.',
      });
      return;
    }

    setVerifying(true);
    try {
      const result = await verifyReferralCode(trimmed);
      setVerification(result);
      if (result.valid) {
        onNotify('success', 'Referral code verified successfully.');
      } else {
        onNotify('error', result.error || 'Invalid referral code.');
      }
    } catch (err) {
      const msg = formatFirebaseError(err);
      setVerification({ valid: false, code: trimmed, error: msg });
      onNotify('error', msg);
    } finally {
      setVerifying(false);
    }
  };

  const handleCodeChange = (value: string) => {
    setCodeInput(value);
    if (verification) {
      setVerification(null);
      setSubmitError(null);
    }
  };

  const handleSubmitReferral = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!verification?.valid || !verification.referrer) {
      setSubmitError('Please verify a valid referral code before registering a referral.');
      return;
    }

    if (!parsedOriginalPrice) {
      setSubmitError('Please enter a valid Original Project Price greater than $0.00.');
      return;
    }

    setSubmitting(true);
    try {
      const referralId = await registerReferral(adminUid, {
        referralCode: verification.code,
        referrer: verification.referrer,
        referredBusinessName: businessName,
        businessOwnerName: ownerName,
        businessOwnerEmail: ownerEmail,
        businessOwnerPhone: ownerPhone,
        originalProjectPrice: parsedOriginalPrice,
      });

      let emailed = false;
      if (user) {
        const idToken = await user.getIdToken();
        emailed = await notifyReferrerEmail(idToken, {
          event: 'registered',
          referralId,
        });
      }

      onNotify(
        'success',
        emailed
          ? 'Referral registered as Pending and confirmation email sent to the referrer.'
          : 'Referral registered successfully as Pending.'
      );
      setCodeInput('');
      setVerification(null);
      setBusinessName('');
      setOwnerName('');
      setOwnerEmail('');
      setOwnerPhone('');
      setPriceInput('');
      onRegistered(referralId);
    } catch (err) {
      const msg = formatFirebaseError(err);
      setSubmitError(msg);
      onNotify('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const referrer = verification?.valid ? verification.referrer : null;

  return (
    <div className="bg-white rounded-[2rem] border border-slate-200 p-6 md:p-8 shadow-sm space-y-8">
      <div>
        <h2 className="text-xl md:text-2xl font-display font-bold text-blue-950">
          Register a New Referral
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Verify the referral code first, enter the referred business details and the{' '}
          <strong>Original Project Price</strong>. The 5% client discount, final client price, and
          10% referrer commission are calculated automatically.
        </p>
      </div>

      {/* Step A: Referral Code Verification */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-blue-950">A. Verify Member Referral Code</h3>

        <form onSubmit={handleVerifyCode} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => handleCodeChange(e.target.value)}
            placeholder="Enter referral code (e.g. MV4821)"
            aria-label="Referral Code"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-sm uppercase tracking-wider text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
          />
          <button
            type="submit"
            disabled={verifying || !codeInput.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-950 px-6 py-3 text-sm font-bold text-white hover:bg-blue-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
          >
            {verifying ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Verifying...
              </>
            ) : (
              <>
                <SearchCheck size={16} />
                Verify Code
              </>
            )}
          </button>
        </form>

        {verification && !verification.valid && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 flex items-start gap-3 text-sm text-red-800"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-600" />
            <div>
              <p className="font-semibold">Invalid referral code</p>
              <p className="text-xs mt-0.5">{verification.error}</p>
            </div>
          </div>
        )}

        {referrer && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-emerald-200/70">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                <CheckCircle2 size={18} className="text-emerald-700" />
                Referrer Verified
              </div>
              <span className="font-mono text-sm font-bold text-emerald-950">
                Code: {verification?.code}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-xs font-medium text-emerald-800">First Name</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {referrer.firstName || 'Not provided'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-emerald-800">Last Name</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {referrer.lastName || 'Not provided'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-emerald-800">Full Name</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {referrer.fullName || 'Not provided'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-emerald-800">Email Address</p>
                <p className="font-semibold text-slate-900 mt-0.5 break-all">{referrer.email}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-emerald-800">Country of Residence</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {referrer.country || 'Not provided'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-emerald-800">Referral Code</p>
                <p className="font-mono font-bold text-blue-950 mt-0.5 break-all">
                  {referrer.referralCode}
                </p>
              </div>
            </div>

            {verification?.isLegacyCode && (
              <p className="mt-3 pt-3 border-t border-emerald-200/70 text-xs text-emerald-900">
                Note: This account currently uses a legacy referral code. You can still register the
                referral now and migrate the member&apos;s code later under Legacy Code Migration.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Step B: Business Information & Project Pricing (enabled strictly after valid verification) */}
      {referrer && (
        <form onSubmit={handleSubmitReferral} className="pt-6 border-t border-slate-100 space-y-6">
          <div className="flex items-center gap-2">
            <Building2 size={18} className="text-orange-600" />
            <h3 className="text-sm font-bold text-blue-950">
              B. Referred Business &amp; Project Pricing
            </h3>
          </div>

          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              {submitError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="admin-business-name"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Referred Business Name <span className="text-orange-600">*</span>
              </label>
              <input
                id="admin-business-name"
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. ABC Plumbing LLC"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="admin-owner-name"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Business Owner&apos;s Full Name <span className="text-orange-600">*</span>
              </label>
              <input
                id="admin-owner-name"
                type="text"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. John Smith"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="admin-owner-email"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Business Owner&apos;s Email{' '}
                <span className="text-xs font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="admin-owner-email"
                type="email"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="owner@business.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
              />
              <p className="text-xs text-slate-500 mt-1">
                Kept private—never exposed to the referrer&apos;s dashboard.
              </p>
            </div>

            <div>
              <label
                htmlFor="admin-owner-phone"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Business Owner&apos;s Phone Number{' '}
                <span className="text-xs font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="admin-owner-phone"
                type="tel"
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                placeholder="(555) 123-4567"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-950 focus:bg-white focus:outline-none transition-colors"
              />
              <p className="text-xs text-slate-500 mt-1">
                Used for duplicate detection and internal contact only.
              </p>
            </div>
          </div>

          {/* Original Project Price Input + Automatic Live Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 md:p-6 space-y-5">
            <div className="flex items-start gap-2.5">
              <Calculator size={18} className="text-blue-950 mt-0.5 shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-blue-950">
                  Automatic Discount &amp; Commission Calculator
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Enter only the original website development price. Client discount (5%), final
                  client price, and referrer commission (10% of original price) are calculated
                  automatically.
                </p>
              </div>
            </div>

            <div className="max-w-sm">
              <label
                htmlFor="admin-original-price"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Original Project Price ($) <span className="text-orange-600">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-slate-400">
                  $
                </span>
                <input
                  id="admin-original-price"
                  type="number"
                  inputMode="decimal"
                  min="1"
                  max="1000000"
                  step="0.01"
                  required
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder="800.00"
                  className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-4 py-3 font-mono tabular-nums text-base font-bold text-blue-950 placeholder:font-normal placeholder:text-slate-400 focus:border-blue-950 focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 px-4">Description</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 px-4 text-slate-700">Original project price</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {livePricing ? formatCurrency(livePricing.originalProjectPrice) : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-slate-700">Client discount (5%)</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-blue-700">
                      {livePricing ? `-${formatCurrency(livePricing.clientDiscountAmount)}` : '—'}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/50">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      Final client price after discount
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-blue-950">
                      {livePricing ? formatCurrency(livePricing.finalClientPrice) : '—'}
                    </td>
                  </tr>
                  <tr className="bg-emerald-50/50">
                    <td className="py-3 px-4 font-bold text-emerald-950">
                      Referrer commission (10% of original price)
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-extrabold text-emerald-700">
                      {livePricing ? formatCurrency(livePricing.commissionAmount) : '—'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2">
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <UserCheck size={14} className="text-slate-400" />
              Saved as <strong className="text-slate-700">Pending</strong> until the project is
              completed and full discounted client payment is confirmed.
            </p>
            <button
              type="submit"
              disabled={submitting || !livePricing}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-orange-600 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Registering Referral...
                </>
              ) : livePricing ? (
                `Register Referral (${formatCurrency(livePricing.commissionAmount)} Pending)`
              ) : (
                'Register Referral'
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

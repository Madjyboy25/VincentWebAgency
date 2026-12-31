import express, { type Request, type Response } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import {
  escapeHtml,
  getAdminAuth,
  getAdminFirestore,
  getAdminNotifyEmail,
  isValidEmail,
  sendTransactionalEmail,
} from './serverUtils.ts';

const ADMIN_EMAIL = 'madjyboy25@gmail.com';
const PUBLIC_SITE_URL = (process.env.VITE_PUBLIC_SITE_URL || 'https://vincentwebagency.com')
  .trim()
  .replace(/\/+$/, '');

function formatUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

/**
 * Looks up a referrer by referral code (supporting short codes and legacy UIDs)
 * and sends a privacy-safe notification email when a business submits a form
 * with their referral code. Never exposes the business's private email or phone.
 */
export async function notifyReferrerOnCodeProvided(
  db: Firestore,
  params: {
    referralCode: string;
    businessName: string;
    submitterEmail: string;
  }
): Promise<boolean> {
  const rawCode = params.referralCode.trim();
  if (!rawCode || rawCode.length > 64) return false;

  const upperCode = rawCode.toUpperCase();
  const candidates = upperCode === rawCode ? [upperCode] : [upperCode, rawCode];

  let referrerUid = '';
  let resolvedCode = upperCode;

  for (const key of candidates) {
    const codeSnap = await db.collection('referralCodes').doc(key).get();
    if (codeSnap.exists) {
      const data = codeSnap.data() as { uid?: string };
      if (data.uid) {
        referrerUid = data.uid;
        resolvedCode = key;
        break;
      }
    }
  }

  let userData: {
    email?: string;
    firstName?: string;
    fullName?: string;
    referralCode?: string;
  } | null = null;

  if (referrerUid) {
    const userSnap = await db.collection('users').doc(referrerUid).get();
    if (userSnap.exists) {
      userData = userSnap.data() as typeof userData;
    }
  } else {
    // Fallback for legacy accounts whose code was their Firebase UID
    const legacySnap = await db.collection('users').doc(rawCode).get();
    if (legacySnap.exists) {
      const data = legacySnap.data() as NonNullable<typeof userData>;
      if (data.referralCode === rawCode) {
        userData = data;
      }
    }
  }

  if (!userData || !userData.email || !isValidEmail(userData.email)) {
    return false;
  }

  const referrerEmail = userData.email.trim().toLowerCase();
  // Never send a self-referral celebration email if the submitter entered their own code
  if (params.submitterEmail && referrerEmail === params.submitterEmail.trim().toLowerCase()) {
    return false;
  }

  const displayName = (userData.firstName || userData.fullName || 'there').trim();
  const activeCode = (userData.referralCode || resolvedCode).trim();
  const safeBusinessLabel = params.businessName.trim() || 'A local business';
  const dashboardUrl = `${PUBLIC_SITE_URL}/referral-dashboard`;

  const subject = `Someone used your Vincent Web Agency referral code (${activeCode})!`;
  const text = [
    `Hi ${displayName},`,
    '',
    `Great news! ${safeBusinessLabel} just submitted a website request on Vincent Web Agency using your referral code (${activeCode}).`,
    '',
    'What happens next:',
    '1. Our team will contact the business and review their project.',
    '2. Once they move forward, we will register the referral in your dashboard as Pending and apply their 5% discount.',
    '3. After the website project is completed and paid in full, we will approve your referral and send you an email confirming your 10% commission.',
    '',
    `View your referral dashboard anytime: ${dashboardUrl}`,
    '',
    'Thank you for spreading the word,',
    'Vincent Web Agency',
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; color: #0f172a; padding: 24px;">
      <div style="background: #172554; color: #ffffff; padding: 22px 24px; border-radius: 16px 16px 0 0;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.18em; color: #fb923c; font-weight: 700;">Vincent Web Agency · Referral Program</div>
        <h1 style="margin: 8px 0 0; font-size: 20px; line-height: 1.35;">Your Referral Code Was Just Used!</h1>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 16px 16px; padding: 24px; background: #ffffff;">
        <p style="margin: 0 0 14px; font-size: 14px; color: #334155;">Hi <strong>${escapeHtml(displayName)}</strong>,</p>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155;">
          Great news! <strong>${escapeHtml(safeBusinessLabel)}</strong> just submitted a website inquiry using your referral code
          <span style="display:inline-block;background:#fff7ed;border:1px solid #fdba74;color:#c2410c;font-family:monospace;font-weight:800;padding:2px 8px;border-radius:6px;">${escapeHtml(activeCode)}</span>.
        </p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 18px; font-size: 13px; color: #475569; line-height: 1.6;">
          <strong style="color: #172554; display: block; margin-bottom: 6px;">What happens next:</strong>
          1. Our team will reach out to the business and finalize their project quote.<br />
          2. Once confirmed, we&apos;ll register the referral in your Member Dashboard and apply their 5% discount.<br />
          3. Once the project is completed and paid in full, you&apos;ll receive an email confirming your <strong>10% commission</strong>.
        </div>
        <a href="${escapeHtml(dashboardUrl)}" style="display: inline-block; background: #f97316; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 12px 20px; border-radius: 10px;">
          Open Referral Dashboard
        </a>
        <p style="margin: 18px 0 0; font-size: 12px; color: #94a3b8;">
          Questions? Simply reply to this email to reach Vincent Web Agency.
        </p>
      </div>
    </div>
  `;

  await sendTransactionalEmail({
    to: referrerEmail,
    replyTo: getAdminNotifyEmail(),
    subject,
    text,
    html,
  });

  return true;
}

type ReferralNotifyEvent = 'registered' | 'approved' | 'rejected';

export function createReferralsRouter(): express.Router {
  const router = express.Router();

  // ---------------------------------------------------------------------------
  // POST /api/referrals/notify
  // Verified Admin ONLY. Reads authoritative referral data from Firestore and
  // emails the referrer when a referral is registered, approved, or cancelled/rejected.
  // ---------------------------------------------------------------------------
  router.post('/notify', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Administrator authentication is required.' });
      return;
    }

    const adminAuth = getAdminAuth();
    const db = getAdminFirestore();
    if (!adminAuth || !db) {
      res.status(503).json({
        error: 'Referral email service is not configured yet (missing FIREBASE_SERVICE_ACCOUNT_JSON).',
      });
      return;
    }

    try {
      const idToken = authHeader.slice('Bearer '.length).trim();
      const decoded = await adminAuth.verifyIdToken(idToken);
      const email = (decoded.email || '').trim().toLowerCase();
      if (!decoded.email_verified || email !== ADMIN_EMAIL) {
        res.status(403).json({ error: 'Administrator access denied.' });
        return;
      }
    } catch (authErr) {
      console.error('Admin token verification failed:', authErr);
      res.status(401).json({ error: 'Invalid or expired administrator session.' });
      return;
    }

    const event = req.body?.event as ReferralNotifyEvent;
    const referralId =
      typeof req.body?.referralId === 'string' ? req.body.referralId.trim().slice(0, 120) : '';

    if (!['registered', 'approved', 'rejected'].includes(event) || !referralId) {
      res.status(400).json({ error: 'Invalid notification event or referralId.' });
      return;
    }

    try {
      const refSnap = await db.collection('referrals').doc(referralId).get();
      if (!refSnap.exists) {
        res.status(404).json({ error: 'Referral record not found.' });
        return;
      }

      const referral = refSnap.data() as {
        referralCode?: string;
        referrerFirstName?: string;
        referrerName?: string;
        referrerEmail?: string;
        referredBusinessName?: string;
        commissionAmount?: number;
        rewardAmount?: number;
        status?: string;
        rejectionReason?: string;
      };

      const referrerEmail = (referral.referrerEmail || '').trim().toLowerCase();
      if (!isValidEmail(referrerEmail)) {
        res.status(400).json({ error: 'Referrer does not have a valid email address on file.' });
        return;
      }

      if (event === 'approved' && referral.status !== 'approved') {
        res.status(400).json({ error: 'Referral is not in approved status.' });
        return;
      }
      if (event === 'rejected' && referral.status !== 'rejected') {
        res.status(400).json({ error: 'Referral is not in cancelled/rejected status.' });
        return;
      }

      const displayName = (referral.referrerFirstName || referral.referrerName || 'there').trim();
      const businessName = (referral.referredBusinessName || 'a referred business').trim();
      const code = (referral.referralCode || '').trim();
      const commission =
        typeof referral.commissionAmount === 'number' && referral.commissionAmount > 0
          ? referral.commissionAmount
          : typeof referral.rewardAmount === 'number'
            ? referral.rewardAmount
            : 0;
      const formattedCommission = formatUsd(commission);
      const dashboardUrl = `${PUBLIC_SITE_URL}/referral-dashboard`;

      let subject = '';
      let text = '';
      let html = '';

      if (event === 'registered') {
        subject = `Your Referral for ${businessName} Has Been Registered!`;
        text = [
          `Hi ${displayName},`,
          '',
          `We just registered ${businessName} under your referral code (${code}) in the Vincent Web Agency Referral Program!`,
          '',
          `Pending 10% Commission: ${formattedCommission}`,
          'Status: Pending (will be approved once the website project is completed and paid in full)',
          '',
          `Track progress anytime in your Member Referral Dashboard: ${dashboardUrl}`,
          '',
          'Thank you for referring a business to Vincent Web Agency!',
        ].join('\n');

        html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; color: #0f172a; padding: 24px;">
            <div style="background: #172554; color: #ffffff; padding: 22px 24px; border-radius: 16px 16px 0 0;">
              <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.18em; color: #fb923c; font-weight: 700;">Vincent Web Agency · Referral Registered</div>
              <h1 style="margin: 8px 0 0; font-size: 20px; line-height: 1.35;">New Referral Registered: ${escapeHtml(businessName)}</h1>
            </div>
            <div style="border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 16px 16px; padding: 24px; background: #ffffff;">
              <p style="margin: 0 0 14px; font-size: 14px; color: #334155;">Hi <strong>${escapeHtml(displayName)}</strong>,</p>
              <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155;">
                We&apos;ve officially registered <strong>${escapeHtml(businessName)}</strong> under your referral code (<strong>${escapeHtml(code)}</strong>).
              </p>
              <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 18px; font-size: 14px;">
                <div style="color: #64748b; font-size: 12px; font-weight: 600;">Estimated Commission (10%)</div>
                <div style="font-family: monospace; font-size: 22px; font-weight: 800; color: #172554; margin-top: 4px;">${escapeHtml(formattedCommission)}</div>
                <div style="font-size: 12px; color: #64748b; margin-top: 6px;">Status: <strong>Pending</strong> — approved once the project is completed and paid in full.</div>
              </div>
              <a href="${escapeHtml(dashboardUrl)}" style="display: inline-block; background: #f97316; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 12px 20px; border-radius: 10px;">
                View Referral Dashboard
              </a>
            </div>
          </div>
        `;
      } else if (event === 'approved') {
        subject = `Referral Approved! You Earned ${formattedCommission} from Vincent Web Agency`;
        text = [
          `Hi ${displayName},`,
          '',
          `Congratulations! Your referral for ${businessName} (Code: ${code}) has been APPROVED!`,
          '',
          `Approved Commission Earned: ${formattedCommission}`,
          'Status: Approved — awaiting manual payout by our team.',
          '',
          `View your updated earnings in your Member Referral Dashboard: ${dashboardUrl}`,
          '',
          'Thank you for partnering with Vincent Web Agency!',
        ].join('\n');

        html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; color: #0f172a; padding: 24px;">
            <div style="background: #065f46; color: #ffffff; padding: 22px 24px; border-radius: 16px 16px 0 0;">
              <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.18em; color: #a7f3d0; font-weight: 700;">Vincent Web Agency · Referral Approved</div>
              <h1 style="margin: 8px 0 0; font-size: 20px; line-height: 1.35;">You Earned ${escapeHtml(formattedCommission)}!</h1>
            </div>
            <div style="border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 16px 16px; padding: 24px; background: #ffffff;">
              <p style="margin: 0 0 14px; font-size: 14px; color: #334155;">Hi <strong>${escapeHtml(displayName)}</strong>,</p>
              <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155;">
                Great news! Your referral for <strong>${escapeHtml(businessName)}</strong> (Code: <strong>${escapeHtml(code)}</strong>) has been completed, paid in full, and officially <strong>Approved</strong>.
              </p>
              <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 12px; padding: 18px; margin-bottom: 18px; text-align: center;">
                <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; color: #047857; font-weight: 700;">Approved Commission</div>
                <div style="font-family: monospace; font-size: 28px; font-weight: 800; color: #065f46; margin-top: 4px;">${escapeHtml(formattedCommission)}</div>
                <div style="font-size: 12px; color: #047857; margin-top: 6px;">Our team will follow up shortly to arrange your payout.</div>
              </div>
              <a href="${escapeHtml(dashboardUrl)}" style="display: inline-block; background: #172554; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 12px 20px; border-radius: 10px;">
                View Your Earnings
              </a>
            </div>
          </div>
        `;
      } else {
        const reason = (referral.rejectionReason || 'Cancelled by administrator.').trim();
        subject = `Update on Your Referral for ${businessName} — Vincent Web Agency`;
        text = [
          `Hi ${displayName},`,
          '',
          `Your referral for ${businessName} (Code: ${code}) has been cancelled and is no longer eligible for a commission.`,
          '',
          `Reason from Vincent Web Agency:`,
          reason,
          '',
          `You can also see this update and reason anytime in your Member Referral Dashboard: ${dashboardUrl}`,
          '',
          'If you have any questions, simply reply to this email.',
          'Vincent Web Agency',
        ].join('\n');

        html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; color: #0f172a; padding: 24px;">
            <div style="background: #7f1d1d; color: #ffffff; padding: 22px 24px; border-radius: 16px 16px 0 0;">
              <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.18em; color: #fecaca; font-weight: 700;">Vincent Web Agency · Referral Update</div>
              <h1 style="margin: 8px 0 0; font-size: 20px; line-height: 1.35;">Referral Cancelled: ${escapeHtml(businessName)}</h1>
            </div>
            <div style="border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 16px 16px; padding: 24px; background: #ffffff;">
              <p style="margin: 0 0 14px; font-size: 14px; color: #334155;">Hi <strong>${escapeHtml(displayName)}</strong>,</p>
              <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155;">
                We&apos;re writing to let you know that your referral for <strong>${escapeHtml(businessName)}</strong> (Code: <strong>${escapeHtml(code)}</strong>) was cancelled and is not eligible for commission.
              </p>
              <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 12px; padding: 16px; margin-bottom: 18px;">
                <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; color: #991b1b; font-weight: 700; margin-bottom: 6px;">Reason</div>
                <div style="font-size: 14px; line-height: 1.6; color: #7f1d1d; white-space: pre-wrap;">${escapeHtml(reason)}</div>
              </div>
              <p style="margin: 0 0 18px; font-size: 13px; color: #475569;">
                This reason is also visible in your Member Referral Dashboard. If you have any questions, simply reply to this email.
              </p>
              <a href="${escapeHtml(dashboardUrl)}" style="display: inline-block; background: #172554; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 12px 20px; border-radius: 10px;">
                Open Referral Dashboard
              </a>
            </div>
          </div>
        `;
      }

      await sendTransactionalEmail({
        to: referrerEmail,
        replyTo: getAdminNotifyEmail(),
        subject,
        text,
        html,
      });

      res.json({ ok: true, emailed: true });
    } catch (err) {
      console.error('referrals/notify error:', err);
      res.status(500).json({ error: 'Failed to send referral notification email.' });
    }
  });

  return router;
}

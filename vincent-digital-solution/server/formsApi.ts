import express, { type Request, type Response } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import {
  checkIpRateLimit,
  escapeHtml,
  getAdminFirestore,
  getAdminNotifyEmail,
  getClientIp,
  isValidEmail,
  sendTransactionalEmail,
} from './serverUtils.ts';
import { notifyReferrerOnCodeProvided } from './referralsApi.ts';

interface AnswerItem {
  label: string;
  value: string;
}

function normalizeAnswers(raw: unknown): AnswerItem[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: AnswerItem[] = [];
  for (const item of raw.slice(0, 45)) {
    if (!item || typeof item !== 'object') continue;
    const rawLabel = (item as { label?: unknown }).label;
    const rawValue = (item as { value?: unknown }).value;
    const label = typeof rawLabel === 'string' ? rawLabel.trim().slice(0, 120) : '';
    let value = '';
    if (typeof rawValue === 'string') {
      value = rawValue.trim().slice(0, 2500);
    } else if (typeof rawValue === 'boolean') {
      value = rawValue ? 'Yes' : 'No';
    } else if (Array.isArray(rawValue)) {
      value = rawValue
        .map((v) => String(v ?? '').trim())
        .filter(Boolean)
        .join(', ')
        .slice(0, 2500);
    }
    if (label && value) {
      cleaned.push({ label, value });
    }
  }
  return cleaned;
}

function buildSubmissionEmail(params: {
  formType: 'contact' | 'intake';
  categoryName: string;
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  serviceArea: string;
  referralCode: string;
  answers: AnswerItem[];
  submissionId: string | null;
}): { subject: string; text: string; html: string } {
  const headline =
    params.formType === 'contact'
      ? `New Contact Inquiry — ${params.fullName}${params.businessName ? ` (${params.businessName})` : ''}`
      : `New ${params.categoryName} Form Submission — ${params.businessName || params.fullName}`;

  const subject = `[Vincent Web Agency] ${headline}`;

  const textLines = [
    'Vincent Web Agency — New Website Form Submission',
    '================================================',
    `Form Category: ${params.categoryName}`,
    `Full Name: ${params.fullName}`,
    params.businessName ? `Business Name: ${params.businessName}` : '',
    `Email: ${params.email}`,
    `Phone: ${params.phone}`,
    params.serviceArea ? `Service Area: ${params.serviceArea}` : '',
    params.referralCode ? `Referral Code: ${params.referralCode}` : '',
    params.submissionId ? `Reference ID: ${params.submissionId}` : '',
    '',
    'Submitted Answers:',
    '------------------',
    ...params.answers.map((a) => `${a.label}: ${a.value}`),
    '',
    'Review and manage this submission anytime in your Admin Dashboard (/admin/forms).',
  ].filter((line) => line !== '');

  const answersHtml = params.answers.length
    ? params.answers
        .map(
          (a) => `
            <tr>
              <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; color: #475569; font-weight: 600; width: 38%; vertical-align: top; font-size: 13px;">
                ${escapeHtml(a.label)}
              </td>
              <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; color: #0f172a; vertical-align: top; font-size: 13px; white-space: pre-wrap;">
                ${escapeHtml(a.value)}
              </td>
            </tr>
          `
        )
        .join('')
    : `<tr><td colspan="2" style="padding: 12px; color: #64748b; font-size: 13px;">No additional answers provided.</td></tr>`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 640px; margin: 0 auto; color: #0f172a; padding: 24px;">
      <div style="background: #172554; color: #ffffff; padding: 22px 24px; border-radius: 16px 16px 0 0;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.18em; color: #fb923c; font-weight: 700;">
          Vincent Web Agency · ${escapeHtml(params.formType === 'contact' ? 'Contact Form' : `${params.categoryName} Quote Form`)}
        </div>
        <h1 style="margin: 8px 0 0; font-size: 20px; line-height: 1.35;">
          ${escapeHtml(params.businessName || params.fullName)}
        </h1>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 16px 16px; padding: 24px; background: #ffffff;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 20px;">
          <tr>
            <td style="padding: 6px 0; color: #64748b; width: 150px; font-weight: 600;">Full Name</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${escapeHtml(params.fullName)}</td>
          </tr>
          ${
            params.businessName
              ? `<tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Business Name</td>
                  <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${escapeHtml(params.businessName)}</td>
                </tr>`
              : ''
          }
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Email</td>
            <td style="padding: 6px 0;"><a href="mailto:${escapeHtml(params.email)}" style="color: #2563eb; font-weight: 600;">${escapeHtml(params.email)}</a></td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Phone</td>
            <td style="padding: 6px 0;"><a href="tel:${escapeHtml(params.phone)}" style="color: #0f172a; font-weight: 600; text-decoration: none;">${escapeHtml(params.phone)}</a></td>
          </tr>
          ${
            params.serviceArea
              ? `<tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Service Area</td>
                  <td style="padding: 6px 0; color: #0f172a;">${escapeHtml(params.serviceArea)}</td>
                </tr>`
              : ''
          }
          ${
            params.referralCode
              ? `<tr>
                  <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Referral Code</td>
                  <td style="padding: 6px 0;">
                    <span style="display: inline-block; background: #fff7ed; border: 1px solid #fdba74; color: #c2410c; font-family: monospace; font-weight: 800; padding: 3px 10px; border-radius: 8px;">
                      ${escapeHtml(params.referralCode)}
                    </span>
                  </td>
                </tr>`
              : ''
          }
        </table>

        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.14em; color: #64748b; font-weight: 700; margin-bottom: 8px;">
          Form Answers
        </div>
        <table style="width: 100%; border-collapse: collapse; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
          ${answersHtml}
        </table>

        <p style="margin: 20px 0 0; font-size: 12px; color: #64748b;">
          Hit <strong>Reply</strong> to respond directly to ${escapeHtml(params.fullName)}, or open your Admin Dashboard (<strong>/admin/forms</strong>) to update status and notes.
        </p>
      </div>
    </div>
  `;

  return {
    subject,
    text: textLines.join('\n'),
    html,
  };
}

export function createFormsRouter(): express.Router {
  const router = express.Router();

  // ---------------------------------------------------------------------------
  // POST /api/forms/submit
  // Accepts Contact Form & all 11 Industry Quote Forms, stores in Firestore
  // (`formSubmissions`) for the Admin Dashboard, and emails contact@vincentwebagency.com.
  // ---------------------------------------------------------------------------
  router.post('/submit', async (req: Request, res: Response) => {
    // Silent honeypot check for spam bots
    const honeypot = typeof req.body?.website_hp === 'string' ? req.body.website_hp.trim() : '';
    if (honeypot.length > 0) {
      res.status(200).json({ ok: true, id: 'accepted' });
      return;
    }

    const ip = getClientIp(req);
    if (!checkIpRateLimit(`form:${ip}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({
        error: 'Too many form submissions in a short time. Please wait a few minutes and try again.',
      });
      return;
    }

    const formType: 'contact' | 'intake' = req.body?.formType === 'contact' ? 'contact' : 'intake';
    const categorySlug =
      typeof req.body?.categorySlug === 'string'
        ? req.body.categorySlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60)
        : formType === 'contact'
          ? 'contact'
          : 'other';
    const categoryName =
      typeof req.body?.categoryName === 'string' && req.body.categoryName.trim()
        ? req.body.categoryName.trim().slice(0, 80)
        : formType === 'contact'
          ? 'Contact Form'
          : 'General Inquiry';

    const fullName =
      typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : '';
    const businessName =
      typeof req.body?.businessName === 'string' ? req.body.businessName.trim().slice(0, 140) : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : '';
    const phone =
      typeof req.body?.phone === 'string' ? req.body.phone.trim().slice(0, 40) : '';
    const serviceArea =
      typeof req.body?.serviceArea === 'string' ? req.body.serviceArea.trim().slice(0, 200) : '';
    const referralCode =
      typeof req.body?.referralCode === 'string'
        ? req.body.referralCode.trim().toUpperCase().slice(0, 32)
        : '';
    const sourcePath =
      typeof req.body?.sourcePath === 'string' ? req.body.sourcePath.trim().slice(0, 120) : '/';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (formType === 'intake' && businessName.length < 1) {
      res.status(400).json({ error: 'Please enter your business name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (phone.length < 5) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }

    const answers = normalizeAnswers(req.body?.answers);
    const db = getAdminFirestore();

    let submissionId: string | null = null;
    let savedToDashboard = false;
    let emailSent = false;

    // 1. Save to Firestore `formSubmissions` so the Admin Dashboard displays every lead
    if (db) {
      try {
        const docRef = db.collection('formSubmissions').doc();
        submissionId = docRef.id;
        await docRef.set({
          formType,
          categorySlug,
          categoryName,
          fullName,
          businessName,
          email,
          phone,
          serviceArea,
          referralCode,
          answers,
          status: 'new',
          adminNotes: '',
          emailNotified: false,
          sourcePath,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        savedToDashboard = true;
      } catch (dbErr) {
        console.error('Failed to save form submission to Firestore:', dbErr);
      }
    }

    // 2. Send formatted notification email to contact@vincentwebagency.com via Resend
    try {
      const { subject, text, html } = buildSubmissionEmail({
        formType,
        categoryName,
        fullName,
        businessName,
        email,
        phone,
        serviceArea,
        referralCode,
        answers,
        submissionId,
      });

      await sendTransactionalEmail({
        to: getAdminNotifyEmail(),
        replyTo: email,
        subject,
        text,
        html,
      });
      emailSent = true;

      if (db && submissionId) {
        await db
          .collection('formSubmissions')
          .doc(submissionId)
          .update({ emailNotified: true })
          .catch(() => {
            // Non-fatal
          });
      }
    } catch (mailErr) {
      console.error('Failed to send form notification email:', mailErr);
    }

    // 3. If the business provided a referral code, also email the referrer
    if (db && referralCode) {
      try {
        await notifyReferrerOnCodeProvided(db, {
          referralCode,
          businessName: businessName || fullName,
          submitterEmail: email,
        });
      } catch (refMailErr) {
        console.error('Failed to email referrer on form referralCode:', refMailErr);
      }
    }

    if (!savedToDashboard && !emailSent) {
      res.status(503).json({
        error:
          'Form service is not configured yet. Please ensure FIREBASE_SERVICE_ACCOUNT_JSON and RESEND_API_KEY are set in server environment secrets.',
      });
      return;
    }

    res.status(201).json({
      ok: true,
      id: submissionId,
      savedToDashboard,
      emailSent,
    });
  });

  return router;
}

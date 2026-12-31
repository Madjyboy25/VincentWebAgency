import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import {
  checkIpRateLimit,
  escapeHtml,
  getAdminAuth,
  getAdminFirestore,
  getAdminNotifyEmail,
  getClientIp,
  isValidEmail,
  sendTransactionalEmail,
  serializeTimestamp,
} from './serverUtils.ts';

const ADMIN_EMAIL = 'madjyboy25@gmail.com';
const GUIDE_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const PUBLIC_SITE_URL = (process.env.VITE_PUBLIC_SITE_URL || 'https://vincentwebagency.com')
  .trim()
  .replace(/\/+$/, '');

const TRACKING_ID_REGEX = /^VWA-\d{4}-[A-Z0-9]{6}$/;
const CODE_REGEX = /^\d{6}$/;

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 45 * 1000; // 45 seconds
const OTP_MAX_ATTEMPTS = 5;
const SESSION_TTL_MS = 60 * 60 * 1000; // 60 minutes

// Server-side session signing secret (uses process.env if set, otherwise cryptographically random per boot)
const SESSION_SIGNING_SECRET =
  process.env.PROJECT_SESSION_SECRET && process.env.PROJECT_SESSION_SECRET.trim().length >= 16
    ? process.env.PROJECT_SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export function maskEmailEnd(rawEmail: string): string {
  const trimmed = rawEmail.trim().toLowerCase();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) return '';
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex);
  if (local.length <= 2) {
    return `••••${domain}`;
  }
  return `••••${local.slice(-2)}${domain}`;
}

function isSafeHttpsUrl(url: string): boolean {
  if (url.length < 10 || url.length > 1000) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeInlineImage(url: string): boolean {
  return (
    url.length <= 280_000 &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)
  );
}

function isSafeAttachmentUrl(url: string): boolean {
  if (!url) return true;
  return isSafeHttpsUrl(url) || isSafeInlineImage(url);
}

function normalizeTrackingId(raw: string): string {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
}

function hashOtpCode(code: string, salt: string): string {
  return crypto.scryptSync(code, salt, 32).toString('hex');
}

function verifyOtpCodeHash(code: string, salt: string, expectedHex: string): boolean {
  const candidate = crypto.scryptSync(code, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

interface SessionPayload {
  trackingId: string;
  exp: number;
  nonce: string;
}

function signSessionToken(trackingId: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload: SessionPayload = {
    trackingId,
    exp: expiresAt,
    nonce: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return {
    token: `${encoded}.${sig}`,
    expiresAt,
  };
}

function verifySessionToken(token: string, expectedTrackingId: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    return (
      typeof payload.trackingId === 'string' &&
      payload.trackingId === expectedTrackingId &&
      typeof payload.exp === 'number' &&
      Date.now() < payload.exp
    );
  } catch {
    return false;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

async function sendVerificationEmail(params: {
  to: string;
  code: string;
  trackingId: string;
  projectTitle: string;
}): Promise<void> {
  const subject = `Your Vincent Web Agency Verification Code: ${params.code}`;
  const safeTitle = escapeHtml(params.projectTitle || params.trackingId);
  const safeTrackingId = escapeHtml(params.trackingId);
  const textBody = [
    'Vincent Web Agency — Project Verification Code',
    '',
    `Project: ${params.projectTitle || params.trackingId} (${params.trackingId})`,
    `Your verification code is: ${params.code}`,
    '',
    'Enter this 6-digit code on the Track My Project page to view your edit request history and submit new edit requests.',
    'This code expires in 10 minutes. If you did not request this code, you can safely ignore this email.',
  ].join('\n');

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; color: #0f172a; padding: 24px;">
      <div style="background: #172554; color: #ffffff; padding: 20px 24px; border-radius: 16px 16px 0 0;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.18em; color: #fb923c; font-weight: 700;">Vincent Web Agency</div>
        <h1 style="margin: 8px 0 0; font-size: 20px; line-height: 1.3;">Project Edit Verification Code</h1>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 16px 16px; padding: 24px; background: #ffffff;">
        <p style="margin: 0 0 12px; font-size: 14px; color: #334155;">
          Use the code below to verify your email address for project <strong>${safeTitle}</strong> (<span style="font-family: monospace;">${safeTrackingId}</span>):
        </p>
        <div style="margin: 20px 0; padding: 18px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; text-align: center;">
          <span style="font-family: monospace; font-size: 32px; font-weight: 800; letter-spacing: 0.25em; color: #172554;">${params.code}</span>
        </div>
        <p style="margin: 0 0 8px; font-size: 13px; color: #475569;">
          This code expires in <strong>10 minutes</strong> and can only be used once.
        </p>
        <p style="margin: 0; font-size: 12px; color: #94a3b8;">
          If you did not request this verification code, you can safely ignore this email.
        </p>
      </div>
    </div>
  `;

  await sendTransactionalEmail({
    to: params.to,
    subject,
    text: textBody,
    html: htmlBody,
  });
}

async function sendAdminRevisionRequestNotification(params: {
  trackingId: string;
  projectTitle: string;
  clientName: string;
  businessName: string;
  clientEmail: string;
  requestTitle: string;
  affectedSection: string;
  description: string;
  attachmentUrl: string;
  attachmentName: string;
}): Promise<void> {
  const adminEmail = getAdminNotifyEmail();
  const isInlineImg = params.attachmentUrl.startsWith('data:image/');
  const attachmentSummary = !params.attachmentUrl
    ? 'None'
    : isInlineImg
      ? `Uploaded screenshot (${params.attachmentName || 'image'}) — view inside Admin Dashboard`
      : params.attachmentUrl;

  const subject = `[Edit Request] ${params.trackingId} — ${params.requestTitle}`;
  const textBody = [
    'Vincent Web Agency — New Client Project Edit Request',
    '',
    `Project ID: ${params.trackingId}`,
    `Project: ${params.projectTitle || params.trackingId}`,
    params.businessName ? `Business: ${params.businessName}` : '',
    params.clientName ? `Client: ${params.clientName}` : '',
    params.clientEmail ? `Client Email: ${params.clientEmail}` : '',
    '',
    `Request Title: ${params.requestTitle}`,
    `Affected Page / Section: ${params.affectedSection}`,
    `Attachment: ${attachmentSummary}`,
    '',
    'Requested Change Details:',
    params.description,
    '',
    'Open the Admin Dashboard (/admin/projects) to review, respond, and update the request status.',
  ]
    .filter(Boolean)
    .join('\n');

  const safeAttachmentHtml = !params.attachmentUrl
    ? '<span style="color:#94a3b8;">None</span>'
    : isInlineImg
      ? `<span>Uploaded screenshot (${escapeHtml(params.attachmentName || 'image')}) — view inside Admin Dashboard</span>`
      : `<a href="${escapeHtml(params.attachmentUrl)}" style="color:#2563eb;word-break:break-all;">${escapeHtml(params.attachmentUrl)}</a>`;

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; padding: 24px;">
      <div style="background: #172554; color: #ffffff; padding: 20px 24px; border-radius: 16px 16px 0 0;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.18em; color: #fb923c; font-weight: 700;">Vincent Web Agency · Project Edit Request</div>
        <h1 style="margin: 8px 0 0; font-size: 20px; line-height: 1.3;">${escapeHtml(params.requestTitle)}</h1>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 16px 16px; padding: 24px; background: #ffffff;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 18px;">
          <tr>
            <td style="padding: 8px 0; color: #64748b; width: 170px; font-weight: 600;">Project ID</td>
            <td style="padding: 8px 0; font-family: monospace; font-weight: 700; color: #172554;">${escapeHtml(params.trackingId)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748b; font-weight: 600;">Project Title</td>
            <td style="padding: 8px 0; color: #0f172a; font-weight: 600;">${escapeHtml(params.projectTitle || params.trackingId)}</td>
          </tr>
          ${
            params.businessName || params.clientName
              ? `<tr>
                  <td style="padding: 8px 0; color: #64748b; font-weight: 600;">Client / Business</td>
                  <td style="padding: 8px 0; color: #0f172a;">${escapeHtml([params.clientName, params.businessName].filter(Boolean).join(' — '))}</td>
                </tr>`
              : ''
          }
          ${
            params.clientEmail
              ? `<tr>
                  <td style="padding: 8px 0; color: #64748b; font-weight: 600;">Client Email</td>
                  <td style="padding: 8px 0;"><a href="mailto:${escapeHtml(params.clientEmail)}" style="color: #2563eb;">${escapeHtml(params.clientEmail)}</a></td>
                </tr>`
              : ''
          }
          <tr>
            <td style="padding: 8px 0; color: #64748b; font-weight: 600;">Affected Page / Section</td>
            <td style="padding: 8px 0; color: #0f172a; font-weight: 600;">${escapeHtml(params.affectedSection)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748b; font-weight: 600;">Reference Attachment</td>
            <td style="padding: 8px 0; color: #0f172a;">${safeAttachmentHtml}</td>
          </tr>
        </table>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #64748b; font-weight: 700; margin-bottom: 8px;">Requested Change Details</div>
          <div style="font-size: 14px; line-height: 1.6; color: #1e293b; white-space: pre-wrap;">${escapeHtml(params.description)}</div>
        </div>
        <p style="margin: 18px 0 0; font-size: 12px; color: #64748b;">
          Log in to the Admin Dashboard (<strong>/admin/projects</strong>) to review this edit request and send your response.
        </p>
      </div>
    </div>
  `;

  await sendTransactionalEmail({
    to: adminEmail,
    replyTo: isValidEmail(params.clientEmail) ? params.clientEmail : undefined,
    subject,
    text: textBody,
    html: htmlBody,
  });
}

export function createProjectVerificationRouter(): express.Router {
  const router = express.Router();

  // ---------------------------------------------------------------------------
  // 1. POST /api/projects/:trackingId/send-code
  // Looks up the private project email server-side, sends a 6-digit OTP code,
  // and returns ONLY the masked email ending (e.g. ••••34@gmail.com).
  // ---------------------------------------------------------------------------
  router.post('/:trackingId/send-code', async (req: Request, res: Response) => {
    const trackingId = normalizeTrackingId(req.params.trackingId);
    if (!TRACKING_ID_REGEX.test(trackingId)) {
      res.status(400).json({ error: 'Invalid Project ID format.' });
      return;
    }

    const ip = getClientIp(req);
    if (!checkIpRateLimit(`send:${ip}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({
        error: 'Too many verification code requests. Please wait a few minutes and try again.',
      });
      return;
    }

    const db = getAdminFirestore();
    if (!db) {
      res.status(503).json({
        error:
          'Email verification service is not configured yet. Set FIREBASE_SERVICE_ACCOUNT_JSON and an email provider (RESEND_API_KEY or SMTP credentials) in server environment secrets.',
      });
      return;
    }

    try {
      const projSnap = await db
        .collection('projects')
        .where('trackingId', '==', trackingId)
        .limit(1)
        .get();

      if (projSnap.empty) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const projectData = projSnap.docs[0].data() as {
        clientEmail?: string;
        title?: string;
      };
      const clientEmail = (projectData.clientEmail || '').trim().toLowerCase();
      if (!clientEmail || !isValidEmail(clientEmail)) {
        res.status(400).json({
          error: 'No client email address is associated with this project. Please contact Vincent Web Agency.',
        });
        return;
      }

      const maskedEmail = maskEmailEnd(clientEmail);
      const challengeRef = db.collection('projectOtpChallenges').doc(trackingId);
      const existingChallengeSnap = await challengeRef.get();
      if (existingChallengeSnap.exists) {
        const existing = existingChallengeSnap.data() as { lastSentAtMs?: number };
        if (
          typeof existing.lastSentAtMs === 'number' &&
          Date.now() - existing.lastSentAtMs < OTP_RESEND_COOLDOWN_MS
        ) {
          const waitSeconds = Math.ceil(
            (OTP_RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAtMs)) / 1000
          );
          res.status(429).json({
            error: `A code was already sent to ${maskedEmail}. Please wait ${waitSeconds} seconds before requesting a new code.`,
            maskedEmail,
          });
          return;
        }
      }

      const code = String(crypto.randomInt(100000, 1000000));
      const salt = crypto.randomBytes(16).toString('hex');
      const codeHash = hashOtpCode(code, salt);
      const nowMs = Date.now();

      await sendVerificationEmail({
        to: clientEmail,
        code,
        trackingId,
        projectTitle: projectData.title || trackingId,
      });

      await challengeRef.set({
        trackingId,
        codeHash,
        salt,
        maskedEmail,
        attempts: 0,
        lastSentAtMs: nowMs,
        expiresAtMs: nowMs + OTP_TTL_MS,
        updatedAt: FieldValue.serverTimestamp(),
      });

      // Keep maskedEmailHint synced on publicProjects for older projects created before this update
      await db
        .collection('publicProjects')
        .doc(trackingId)
        .update({
          maskedEmailHint: maskedEmail,
        })
        .catch(() => {
          // Non-fatal if publicProjects doc does not need update
        });

      res.json({
        ok: true,
        maskedEmail,
        expiresInMinutes: 10,
        message: `We sent a code to your email address (${maskedEmail}).`,
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'EMAIL_PROVIDER_NOT_CONFIGURED') {
        res.status(503).json({
          error:
            'Email delivery is not configured yet. Add RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS to server environment secrets.',
        });
        return;
      }
      console.error('send-code error:', err);
      res.status(500).json({
        error: 'Unable to send verification code right now. Please try again shortly.',
      });
    }
  });

  // ---------------------------------------------------------------------------
  // 2. POST /api/projects/:trackingId/verify-code
  // Verifies the 6-digit code in constant time and issues a 60-minute Bearer token
  // bound strictly to this trackingId.
  // ---------------------------------------------------------------------------
  router.post('/:trackingId/verify-code', async (req: Request, res: Response) => {
    const trackingId = normalizeTrackingId(req.params.trackingId);
    if (!TRACKING_ID_REGEX.test(trackingId)) {
      res.status(400).json({ error: 'Invalid Project ID format.' });
      return;
    }

    const ip = getClientIp(req);
    if (!checkIpRateLimit(`verify:${ip}`, 20, 15 * 60 * 1000)) {
      res.status(429).json({
        error: 'Too many verification attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().replace(/\s+/g, '') : '';
    if (!CODE_REGEX.test(rawCode)) {
      res.status(400).json({ error: 'Please enter the 6-digit verification code sent to your email.' });
      return;
    }

    const db = getAdminFirestore();
    if (!db) {
      res.status(503).json({ error: 'Verification service is not configured yet.' });
      return;
    }

    try {
      const challengeRef = db.collection('projectOtpChallenges').doc(trackingId);
      const snap = await challengeRef.get();
      if (!snap.exists) {
        res.status(400).json({
          error: 'No active verification code found. Please request a new code.',
        });
        return;
      }

      const challenge = snap.data() as {
        codeHash: string;
        salt: string;
        maskedEmail: string;
        attempts: number;
        expiresAtMs: number;
      };

      if (Date.now() > challenge.expiresAtMs) {
        await challengeRef.delete();
        res.status(400).json({
          error: 'That verification code has expired. Please request a new code.',
        });
        return;
      }

      if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
        await challengeRef.delete();
        res.status(429).json({
          error: 'Too many incorrect attempts. Please request a new verification code.',
        });
        return;
      }

      const isValid = verifyOtpCodeHash(rawCode, challenge.salt, challenge.codeHash);
      if (!isValid) {
        const nextAttempts = challenge.attempts + 1;
        if (nextAttempts >= OTP_MAX_ATTEMPTS) {
          await challengeRef.delete();
          res.status(400).json({
            error: 'Incorrect code. Maximum attempts reached — please request a new code.',
          });
          return;
        }
        await challengeRef.update({ attempts: nextAttempts });
        const remaining = OTP_MAX_ATTEMPTS - nextAttempts;
        res.status(400).json({
          error: `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        });
        return;
      }

      // Single-use: consume the challenge immediately
      await challengeRef.delete();
      const { token, expiresAt } = signSessionToken(trackingId);

      res.json({
        ok: true,
        token,
        expiresAt,
        maskedEmail: challenge.maskedEmail,
      });
    } catch (err) {
      console.error('verify-code error:', err);
      res.status(500).json({ error: 'Could not verify code right now. Please try again.' });
    }
  });

  // ---------------------------------------------------------------------------
  // 3. GET /api/projects/:trackingId/revision-requests
  // Requires verified Bearer token for this exact trackingId.
  // ---------------------------------------------------------------------------
  router.get('/:trackingId/revision-requests', async (req: Request, res: Response) => {
    const trackingId = normalizeTrackingId(req.params.trackingId);
    if (!TRACKING_ID_REGEX.test(trackingId)) {
      res.status(400).json({ error: 'Invalid Project ID format.' });
      return;
    }

    const token = extractBearerToken(req);
    if (!token || !verifySessionToken(token, trackingId)) {
      res.status(401).json({ error: 'Email verification is required to view edit request history.' });
      return;
    }

    const db = getAdminFirestore();
    if (!db) {
      res.status(503).json({ error: 'Verification service is not configured yet.' });
      return;
    }

    try {
      const snap = await db
        .collection('publicProjects')
        .doc(trackingId)
        .collection('revisionRequests')
        .orderBy('createdAt', 'desc')
        .get();

      const requests = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || ''),
          description: String(data.description || ''),
          affectedSection: String(data.affectedSection || ''),
          attachmentUrl: String(data.attachmentUrl || ''),
          attachmentName: String(data.attachmentName || ''),
          status: String(data.status || 'submitted'),
          adminResponse: String(data.adminResponse || ''),
          createdAt: serializeTimestamp(data.createdAt),
          updatedAt: serializeTimestamp(data.updatedAt),
          completedAt: serializeTimestamp(data.completedAt),
        };
      });

      res.json({ ok: true, requests });
    } catch (err) {
      console.error('fetch revision-requests error:', err);
      res.status(500).json({ error: 'Unable to load edit request history right now.' });
    }
  });

  // ---------------------------------------------------------------------------
  // 4. POST /api/projects/:trackingId/revision-requests
  // Requires verified Bearer token for this exact trackingId.
  // Saves revision request to Firestore AND emails contact@vincentwebagency.com.
  // ---------------------------------------------------------------------------
  router.post('/:trackingId/revision-requests', async (req: Request, res: Response) => {
    const trackingId = normalizeTrackingId(req.params.trackingId);
    if (!TRACKING_ID_REGEX.test(trackingId)) {
      res.status(400).json({ error: 'Invalid Project ID format.' });
      return;
    }

    const token = extractBearerToken(req);
    if (!token || !verifySessionToken(token, trackingId)) {
      res.status(401).json({ error: 'Email verification is required to submit an edit request.' });
      return;
    }

    const db = getAdminFirestore();
    if (!db) {
      res.status(503).json({ error: 'Verification service is not configured yet.' });
      return;
    }

    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 3000) : '';
    const affectedSection =
      typeof req.body?.affectedSection === 'string'
        ? req.body.affectedSection.trim().slice(0, 160)
        : '';
    const attachmentUrl =
      typeof req.body?.attachmentUrl === 'string' ? req.body.attachmentUrl.trim() : '';
    const attachmentName =
      typeof req.body?.attachmentName === 'string'
        ? req.body.attachmentName.trim().slice(0, 120)
        : '';

    if (title.length < 3) {
      res.status(400).json({ error: 'Please enter a Request Title (at least 3 characters).' });
      return;
    }
    if (affectedSection.length < 1) {
      res.status(400).json({ error: 'Please specify the affected website page or section.' });
      return;
    }
    if (description.length < 5) {
      res.status(400).json({ error: 'Please describe the requested change (at least 5 characters).' });
      return;
    }
    if (attachmentUrl && !isSafeAttachmentUrl(attachmentUrl)) {
      res.status(400).json({
        error: 'Reference attachment must be an https:// link or a compressed JPG/PNG/WebP screenshot.',
      });
      return;
    }

    try {
      const publicProjSnap = await db.collection('publicProjects').doc(trackingId).get();
      if (!publicProjSnap.exists) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const publicData = publicProjSnap.data() as {
        archived?: boolean;
        status?: string;
        title?: string;
        clientName?: string;
        businessName?: string;
      };
      if (publicData.archived || publicData.status === 'cancelled') {
        res.status(403).json({
          error: 'New edit requests are closed because this project is archived or cancelled.',
        });
        return;
      }

      const reqRef = db
        .collection('publicProjects')
        .doc(trackingId)
        .collection('revisionRequests')
        .doc();
      const histRef = db
        .collection('publicProjects')
        .doc(trackingId)
        .collection('history')
        .doc(`rev_${reqRef.id}`);

      const batch = db.batch();
      batch.set(reqRef, {
        title,
        description,
        affectedSection,
        attachmentUrl,
        attachmentName,
        status: 'submitted',
        adminResponse: '',
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        completedAt: null,
      });

      batch.set(histRef, {
        eventType: 'Revision Request Submitted',
        summary: `Edit request submitted: ${title}`.slice(0, 240),
        requestId: reqRef.id,
        createdAt: FieldValue.serverTimestamp(),
      });

      await batch.commit();

      // Notify contact@vincentwebagency.com via Resend (non-blocking if email has a transient error)
      try {
        const privateProjSnap = await db
          .collection('projects')
          .where('trackingId', '==', trackingId)
          .limit(1)
          .get();
        const privateData = privateProjSnap.empty
          ? {}
          : (privateProjSnap.docs[0].data() as {
              clientEmail?: string;
              clientName?: string;
              businessName?: string;
              title?: string;
            });

        await sendAdminRevisionRequestNotification({
          trackingId,
          projectTitle: String(privateData.title || publicData.title || trackingId),
          clientName: String(privateData.clientName || publicData.clientName || ''),
          businessName: String(privateData.businessName || publicData.businessName || ''),
          clientEmail: String(privateData.clientEmail || '').trim(),
          requestTitle: title,
          affectedSection,
          description,
          attachmentUrl,
          attachmentName,
        });
      } catch (mailErr) {
        console.error('Failed to send admin edit request notification email:', mailErr);
      }

      const nowIso = new Date().toISOString();
      res.status(201).json({
        ok: true,
        request: {
          id: reqRef.id,
          title,
          description,
          affectedSection,
          attachmentUrl,
          attachmentName,
          status: 'submitted',
          adminResponse: '',
          createdAt: nowIso,
          updatedAt: nowIso,
          completedAt: null,
        },
      });
    } catch (err) {
      console.error('submit revision-request error:', err);
      res.status(500).json({ error: 'Unable to submit edit request right now. Please try again.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Shared helper to load uploaded PDF handover guide chunks and email the PDF
  // ---------------------------------------------------------------------------
  interface StoredHandoverGuide {
    fileName?: string;
    fileSizeBytes?: number;
    mimeType?: string;
    chunkCount?: number;
    updatedAt?: string | null;
  }

  async function loadHandoverGuidePdfBase64(
    db: NonNullable<ReturnType<typeof getAdminFirestore>>,
    trackingId: string
  ): Promise<string | null> {
    const chunksSnap = await db
      .collection('publicProjects')
      .doc(trackingId)
      .collection('handoverGuideChunks')
      .orderBy('index', 'asc')
      .get();

    if (chunksSnap.empty) return null;
    const base64 = chunksSnap.docs.map((d) => String(d.data().data || '')).join('');
    if (!base64 || !base64.startsWith('JVBERi0')) return null;
    return base64;
  }

  async function sendProjectHandoverGuideEmail(params: {
    to: string;
    trackingId: string;
    projectTitle: string;
    businessName: string;
    clientName: string;
    fileName: string;
    pdfBase64: string;
  }): Promise<void> {
    const portalUrl = `${PUBLIC_SITE_URL}/track-project?id=${encodeURIComponent(params.trackingId)}`;
    const contactEmail = getAdminNotifyEmail();
    const greetingName = params.clientName.trim() || params.businessName.trim() || 'there';
    const safeFileName = (params.fileName || `Website-Handover-Guide-${params.trackingId}.pdf`)
      .replace(/[^a-zA-Z0-9._ -]/g, '_')
      .slice(0, 120);

    const subject = `Your Website Handover Guide (PDF Attached) — ${params.projectTitle || params.trackingId}`;

    const textLines = [
      `Hi ${greetingName},`,
      '',
      `Your Website Handover Guide for ${params.projectTitle || params.trackingId} is attached to this email as a PDF (${safeFileName}).`,
      '',
      'Please open the attached PDF to view everything you need to manage and use your new website—including step-by-step instructions, the tools powering your site, your Project ID, and Vincent Web Agency support contact details.',
      '',
      `Project ID: ${params.trackingId}`,
      `Track My Project Portal: ${portalUrl}`,
      `Support Email: ${contactEmail}`,
      'Phone: (862) 335-4700',
      '',
      'Thank you for choosing Vincent Web Agency!',
    ];

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; color: #0f172a; padding: 24px;">
        <div style="background: #172554; color: #ffffff; padding: 24px; border-radius: 16px 16px 0 0;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.18em; color: #fb923c; font-weight: 700;">Vincent Web Agency · Website Handover Guide</div>
          <h1 style="margin: 8px 0 4px; font-size: 20px; line-height: 1.35;">Your Website Handover Guide PDF Is Attached</h1>
          <p style="margin: 0; font-size: 13px; color: #cbd5e1;">
            ${escapeHtml(params.projectTitle || params.trackingId)}${params.businessName ? ` · ${escapeHtml(params.businessName)}` : ''}
          </p>
        </div>

        <div style="border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 16px 16px; padding: 24px; background: #ffffff;">
          <p style="margin: 0 0 14px; font-size: 14px; color: #334155;">
            Hi <strong>${escapeHtml(greetingName)}</strong>,
          </p>
          <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.65; color: #334155;">
            Please open the attached PDF file (<strong>${escapeHtml(safeFileName)}</strong>) to view your complete Website Handover Guide—including how to use your website, the tools powering it, your Project ID, and how to reach our team anytime.
          </p>

          <div style="background: #fff7ed; border: 1px solid #fed7aa; border-radius: 12px; padding: 14px 16px; margin-bottom: 18px;">
            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; color: #c2410c; font-weight: 800;">Attached PDF Guide</div>
            <div style="font-size: 14px; font-weight: 700; color: #172554; margin-top: 4px;">${escapeHtml(safeFileName)}</div>
            <div style="font-size: 12px; color: #64748b; margin-top: 2px;">Open the attachment at the bottom or top of this email to view or save a copy.</div>
          </div>

          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 18px; font-size: 13px; color: #334155; line-height: 1.7;">
            <div><strong>Project ID:</strong> <span style="font-family: monospace; font-weight: 700; color: #172554;">${escapeHtml(params.trackingId)}</span></div>
            <div><strong>Support Email:</strong> <a href="mailto:${escapeHtml(contactEmail)}" style="color: #ea580c; text-decoration: none; font-weight: 600;">${escapeHtml(contactEmail)}</a></div>
            <div><strong>Phone:</strong> <a href="tel:8623354700" style="color: #ea580c; text-decoration: none; font-weight: 600;">(862) 335-4700</a></div>
          </div>

          <a href="${escapeHtml(portalUrl)}" style="display: inline-block; background: #f97316; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 12px 20px; border-radius: 10px;">
            Open Track My Project Portal
          </a>
        </div>
      </div>
    `;

    await sendTransactionalEmail({
      to: params.to,
      replyTo: contactEmail,
      subject,
      text: textLines.join('\n'),
      html,
      attachments: [
        {
          filename: safeFileName,
          content: params.pdfBase64,
          contentType: 'application/pdf',
        },
      ],
    });
  }

  // ---------------------------------------------------------------------------
  // 5. POST /api/projects/:trackingId/handover-guide/send-admin
  // Verified Admin triggers emailing the uploaded Website Handover Guide PDF.
  // ---------------------------------------------------------------------------
  router.post('/:trackingId/handover-guide/send-admin', async (req: Request, res: Response) => {
    try {
      const trackingId = normalizeTrackingId(String(req.params.trackingId || ''));
      if (!TRACKING_ID_REGEX.test(trackingId)) {
        res.status(400).json({ error: 'Invalid Project ID format.' });
        return;
      }

      const idToken = extractBearerToken(req);
      if (!idToken) {
        res.status(401).json({ error: 'Admin authentication required.' });
        return;
      }

      const adminAuth = getAdminAuth();
      const db = getAdminFirestore();
      if (!adminAuth || !db) {
        res.status(503).json({
          error:
            'Email delivery requires FIREBASE_SERVICE_ACCOUNT_JSON and RESEND_API_KEY configured on the server.',
        });
        return;
      }

      let decoded;
      try {
        decoded = await adminAuth.verifyIdToken(idToken);
      } catch {
        res.status(401).json({ error: 'Invalid or expired admin session.' });
        return;
      }

      if (
        !decoded.email_verified ||
        String(decoded.email || '').trim().toLowerCase() !== ADMIN_EMAIL
      ) {
        res.status(403).json({ error: 'Verified administrator access required.' });
        return;
      }

      const projectSnap = await db
        .collection('projects')
        .where('trackingId', '==', trackingId)
        .limit(1)
        .get();

      if (projectSnap.empty) {
        res.status(404).json({ error: 'Project record not found.' });
        return;
      }

      const projectData = projectSnap.docs[0].data() as {
        clientEmail?: string;
        clientName?: string;
        businessName?: string;
        title?: string;
        handoverGuide?: StoredHandoverGuide | null;
      };

      const clientEmail = String(projectData.clientEmail || '').trim().toLowerCase();
      if (!clientEmail || !isValidEmail(clientEmail)) {
        res.status(400).json({ error: 'This project does not have a valid client email on file.' });
        return;
      }

      const pdfBase64 = await loadHandoverGuidePdfBase64(db, trackingId);
      if (!projectData.handoverGuide?.fileName || !pdfBase64) {
        res.status(400).json({ error: 'Please upload the Website Handover Guide PDF first.' });
        return;
      }

      await sendProjectHandoverGuideEmail({
        to: clientEmail,
        trackingId,
        projectTitle: String(projectData.title || trackingId),
        businessName: String(projectData.businessName || ''),
        clientName: String(projectData.clientName || ''),
        fileName: String(projectData.handoverGuide.fileName),
        pdfBase64,
      });

      res.status(200).json({
        ok: true,
        maskedEmail: maskEmailEnd(clientEmail),
      });
    } catch (err) {
      console.error('handover-guide send-admin error:', err);
      res.status(500).json({
        error:
          err instanceof Error && err.message.includes('RESEND_API_KEY')
            ? 'Email service is not configured yet (RESEND_API_KEY missing on server).'
            : 'Unable to send Website Handover Guide email right now.',
      });
    }
  });

  // ---------------------------------------------------------------------------
  // 6. POST /api/projects/:trackingId/handover-guide/send
  // Client clicks "Send to My Email" on Track My Project -> emails owner on file
  // (rate-limited, never accepts recipient email from browser, returns masked email only).
  // ---------------------------------------------------------------------------
  router.post('/:trackingId/handover-guide/send', async (req: Request, res: Response) => {
    try {
      const trackingId = normalizeTrackingId(String(req.params.trackingId || ''));
      if (!TRACKING_ID_REGEX.test(trackingId)) {
        res.status(400).json({ error: 'Invalid Project ID format.' });
        return;
      }

      const ip = getClientIp(req);
      if (!checkIpRateLimit(`guide:${ip}`, 8, 15 * 60 * 1000)) {
        res.status(429).json({
          error: 'Too many guide email requests. Please wait a few minutes and try again.',
        });
        return;
      }

      const db = getAdminFirestore();
      if (!db) {
        res.status(503).json({
          error:
            'Email delivery is not configured yet on the server. Please contact Vincent Web Agency.',
        });
        return;
      }

      const cooldownRef = db.collection('projectGuideSendCooldowns').doc(trackingId);
      const cooldownSnap = await cooldownRef.get();
      if (cooldownSnap.exists) {
        const lastSentAtMs = Number(cooldownSnap.data()?.lastSentAtMs || 0);
        const remainingMs = GUIDE_RESEND_COOLDOWN_MS - (Date.now() - lastSentAtMs);
        if (remainingMs > 0) {
          const waitSeconds = Math.ceil(remainingMs / 1000);
          res.status(429).json({
            error: `The guide was just sent. Please wait ${waitSeconds} seconds before sending it again.`,
          });
          return;
        }
      }

      const projectSnap = await db
        .collection('projects')
        .where('trackingId', '==', trackingId)
        .limit(1)
        .get();

      if (projectSnap.empty) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const projectData = projectSnap.docs[0].data() as {
        clientEmail?: string;
        clientName?: string;
        businessName?: string;
        title?: string;
        handoverGuide?: StoredHandoverGuide | null;
      };

      const clientEmail = String(projectData.clientEmail || '').trim().toLowerCase();
      if (!clientEmail || !isValidEmail(clientEmail)) {
        res.status(400).json({ error: 'No client email address is on file for this project.' });
        return;
      }

      const pdfBase64 = await loadHandoverGuidePdfBase64(db, trackingId);
      if (!projectData.handoverGuide?.fileName || !pdfBase64) {
        res.status(400).json({ error: 'Website Handover Guide PDF has not been uploaded yet.' });
        return;
      }

      await sendProjectHandoverGuideEmail({
        to: clientEmail,
        trackingId,
        projectTitle: String(projectData.title || trackingId),
        businessName: String(projectData.businessName || ''),
        clientName: String(projectData.clientName || ''),
        fileName: String(projectData.handoverGuide.fileName),
        pdfBase64,
      });

      await cooldownRef.set({
        lastSentAtMs: Date.now(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      res.status(200).json({
        ok: true,
        maskedEmail: maskEmailEnd(clientEmail),
      });
    } catch (err) {
      console.error('handover-guide send-client error:', err);
      res.status(500).json({
        error:
          err instanceof Error && err.message.includes('RESEND_API_KEY')
            ? 'Email service is temporarily unavailable. Please contact Vincent Web Agency.'
            : 'Unable to email the guide right now. Please try again shortly.',
      });
    }
  });

  return router;
}

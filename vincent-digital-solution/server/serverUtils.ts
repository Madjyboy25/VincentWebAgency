import type { Request } from 'express';
import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, Timestamp, type Firestore } from 'firebase-admin/firestore';
import nodemailer from 'nodemailer';

const EMAIL_REGEX = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]{2,}$/;

// Lightweight in-memory per-IP rate limiting
const ipRateWindows = new Map<string, { count: number; resetAt: number }>();

export function getAdminNotifyEmail(): string {
  const configured = process.env.ADMIN_NOTIFY_EMAIL?.trim();
  if (configured && isValidEmail(configured)) {
    return configured;
  }
  return 'contact@vincentwebagency.com';
}

export function checkIpRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = ipRateWindows.get(key);
  if (!entry || now >= entry.resetAt) {
    ipRateWindows.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function isValidEmail(raw: string): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 254) return false;
  // Block CR/LF header injection
  if (/[\r\n]/.test(trimmed)) return false;
  return EMAIL_REGEX.test(trimmed);
}

export function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHeaderValue(value: string): string {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

function ensureAdminApp(): boolean {
  if (getApps().length > 0) {
    return true;
  }

  const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!rawServiceAccount) {
    return false;
  }

  try {
    const jsonString = rawServiceAccount.startsWith('{')
      ? rawServiceAccount
      : Buffer.from(rawServiceAccount, 'base64').toString('utf8');
    const parsed = JSON.parse(jsonString) as ServiceAccount;
    initializeApp({
      credential: cert(parsed),
    });
    return true;
  } catch (err) {
    console.error('Failed to initialize Firebase Admin SDK:', err);
    return false;
  }
}

export function getAdminFirestore(): Firestore | null {
  if (!ensureAdminApp()) return null;
  return getFirestore();
}

export function getAdminAuth(): Auth | null {
  if (!ensureAdminApp()) return null;
  return getAuth();
}

export function serializeTimestamp(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    const fn = (val as { toDate?: unknown }).toDate;
    if (typeof fn === 'function') {
      return (fn as () => Date)().toISOString();
    }
  }
  if (typeof val === 'string') return val;
  return null;
}

export interface TransactionalEmailAttachment {
  filename: string;
  content: string; // base64 string
  contentType?: string;
}

export interface TransactionalEmailParams {
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
  attachments?: TransactionalEmailAttachment[];
}

export async function sendTransactionalEmail(params: TransactionalEmailParams): Promise<void> {
  const toAddress = params.to.trim();
  if (!isValidEmail(toAddress)) {
    throw new Error('INVALID_RECIPIENT_EMAIL');
  }

  const safeSubject = sanitizeHeaderValue(params.subject).slice(0, 200);
  const safeReplyTo =
    params.replyTo && isValidEmail(params.replyTo) ? params.replyTo.trim() : undefined;
  const safeAttachments = (params.attachments || [])
    .filter((a) => a && a.filename && a.content)
    .map((a) => ({
      filename: sanitizeHeaderValue(a.filename).slice(0, 140),
      content: a.content,
      contentType: a.contentType || 'application/pdf',
    }));

  // Option A: Resend HTTP API (recommended)
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const fromAddress =
      process.env.EMAIL_FROM?.trim() || 'Vincent Web Agency <onboarding@resend.dev>';
    const payload: Record<string, unknown> = {
      from: fromAddress,
      to: [toAddress],
      subject: safeSubject,
      text: params.text,
      html: params.html,
    };
    if (safeReplyTo) {
      payload.reply_to = safeReplyTo;
    }
    if (safeAttachments.length > 0) {
      payload.attachments = safeAttachments.map((a) => ({
        filename: a.filename,
        content: a.content,
      }));
    }

    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!resp.ok) {
      const detail = await resp.text().catch(() => '');
      console.error('Resend API email error:', resp.status, detail);
      throw new Error('EMAIL_SEND_FAILED');
    }
    return;
  }

  // Option B: SMTP fallback (e.g. Gmail App Password, Brevo, Zoho, SendGrid SMTP)
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpPort = Number(process.env.SMTP_PORT || 465);

  if (smtpHost && smtpUser && smtpPass) {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: Number.isFinite(smtpPort) ? smtpPort : 465,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const fromAddress = process.env.EMAIL_FROM?.trim() || `Vincent Web Agency <${smtpUser}>`;
    await transporter.sendMail({
      from: fromAddress,
      to: toAddress,
      ...(safeReplyTo ? { replyTo: safeReplyTo } : {}),
      subject: safeSubject,
      text: params.text,
      html: params.html,
      ...(safeAttachments.length > 0
        ? {
            attachments: safeAttachments.map((a) => ({
              filename: a.filename,
              content: Buffer.from(a.content, 'base64'),
              contentType: a.contentType,
            })),
          }
        : {}),
    });
    return;
  }

  throw new Error('EMAIL_PROVIDER_NOT_CONFIGURED');
}

import type { Timestamp } from 'firebase/firestore';
import type {
  ManagedProjectStatus,
  MilestoneStatus,
  ProjectCategory,
  ProjectMilestone,
  RevisionRequestStatus,
} from '../types/project';

export const PROJECT_TRACKING_ID_REGEX = /^VWA-\d{4}-[A-Z0-9]{6}$/;

// Unambiguous uppercase alphanumeric characters (excludes 0/O/1/I for error-free manual entry)
const TRACKING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'Landing Page / Showcase Website',
  'Business Website',
  'E-commerce Website',
  'Web Application',
  'Website Redesign',
  'Custom Project',
];

export const PROJECT_STATUSES: ManagedProjectStatus[] = [
  'pending',
  'in_progress',
  'on_hold',
  'completed',
  'cancelled',
];

export const MILESTONE_STATUSES: MilestoneStatus[] = [
  'not_started',
  'in_progress',
  'completed',
  'on_hold',
];

export const REVISION_STATUSES: RevisionRequestStatus[] = [
  'submitted',
  'under_review',
  'approved',
  'in_progress',
  'completed',
  'declined',
];

export function createDefaultMilestones(): ProjectMilestone[] {
  const titles = [
    'Project Confirmation',
    'Design and Planning',
    'Website Development',
    'Client Review',
    'Revisions and Improvements',
    'Client Provide Domain Name',
    'Final Delivery',
  ];
  return titles.map((title, idx) => ({
    id: `m_${idx + 1}`,
    order: idx + 1,
    title,
    status: 'not_started',
    updatedAt: null,
  }));
}

/**
 * Ensures older projects created before "Client Provide Domain Name" existed
 * automatically display it between "Revisions and Improvements" and "Final Delivery".
 */
export function ensureDomainMilestone(milestones: ProjectMilestone[]): ProjectMilestone[] {
  if (!milestones || milestones.length === 0) {
    return createDefaultMilestones();
  }

  const alreadyHasDomain = milestones.some((m) => {
    const t = m.title.trim().toLowerCase();
    return t === 'client provide domain name' || t === 'client provided domain name';
  });

  if (alreadyHasDomain) {
    return milestones.map((m, idx) => ({ ...m, order: idx + 1 }));
  }

  const allAlreadyDone = milestones.every((m) => m.status === 'completed');
  const domainMilestone: ProjectMilestone = {
    id: 'm_domain',
    order: 0,
    title: 'Client Provide Domain Name',
    status: allAlreadyDone ? 'completed' : 'not_started',
    updatedAt: null,
  };

  const finalDeliveryIdx = milestones.findIndex(
    (m) => m.title.trim().toLowerCase() === 'final delivery'
  );
  const revisionsIdx = milestones.findIndex(
    (m) => m.title.trim().toLowerCase() === 'revisions and improvements'
  );

  let insertAt = milestones.length;
  if (finalDeliveryIdx >= 0) {
    insertAt = finalDeliveryIdx;
  } else if (revisionsIdx >= 0) {
    insertAt = revisionsIdx + 1;
  }

  const next = [
    ...milestones.slice(0, insertAt),
    domainMilestone,
    ...milestones.slice(insertAt),
  ];

  return next.map((m, idx) => ({ ...m, order: idx + 1 }));
}

export function normalizeTrackingId(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidTrackingId(raw?: string | null): boolean {
  if (!raw) return false;
  return PROJECT_TRACKING_ID_REGEX.test(normalizeTrackingId(raw));
}

export function generateCandidateProjectTrackingId(year = new Date().getFullYear()): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 6; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += TRACKING_ALPHABET[bytes[i] % TRACKING_ALPHABET.length];
  }
  return `VWA-${year}-${suffix}`;
}

export function computeMilestoneProgress(milestones: ProjectMilestone[]): number {
  if (!milestones.length) return 0;
  let score = 0;
  for (const m of milestones) {
    if (m.status === 'completed') score += 1;
    else if (m.status === 'in_progress') score += 0.5;
  }
  return Math.round((score / milestones.length) * 100);
}

export function formatManagedProjectStatus(status: ManagedProjectStatus): string {
  switch (status) {
    case 'pending':
      return 'Pending';
    case 'in_progress':
      return 'In Progress';
    case 'on_hold':
      return 'On Hold';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
  }
}

export function formatMilestoneStatus(status: MilestoneStatus): string {
  switch (status) {
    case 'not_started':
      return 'Not Started';
    case 'in_progress':
      return 'In Progress';
    case 'completed':
      return 'Completed';
    case 'on_hold':
      return 'On Hold';
  }
}

export function formatRevisionStatus(status: RevisionRequestStatus): string {
  switch (status) {
    case 'submitted':
      return 'Submitted';
    case 'under_review':
      return 'Under Review';
    case 'approved':
      return 'Approved';
    case 'in_progress':
      return 'In Progress';
    case 'completed':
      return 'Completed';
    case 'declined':
      return 'Declined';
  }
}

export function formatDateString(dateStr?: string | null): string {
  if (!dateStr) return 'Not set';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return dateStr;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimeTimestamp(ts?: Timestamp | string | null): string {
  if (!ts) return 'Just now';
  try {
    const date =
      typeof ts === 'string'
        ? new Date(ts)
        : typeof ts.toDate === 'function'
          ? ts.toDate()
          : new Date(ts as unknown as string);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '—';
  }
}

/**
 * Masks an email address so only the last 2 characters before `@` and the domain are visible
 * (e.g. `johndoe34@gmail.com` -> `••••••34@gmail.com`). Never exposes the full address.
 */
export function maskEmailEnd(rawEmail?: string | null): string {
  if (!rawEmail) return '';
  const trimmed = rawEmail.trim().toLowerCase();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) return '';
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex); // includes '@'
  if (local.length <= 2) {
    return `••••${domain}`;
  }
  const visibleEnd = local.slice(-2);
  return `••••${visibleEnd}${domain}`;
}

export function isSafeExternalHttpsUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.length < 10 || trimmed.length > 1000) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeInlineImageDataUrl(url?: string | null): boolean {
  if (!url) return false;
  return (
    url.length <= 280_000 &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)
  );
}

export function isSafeAttachmentUrl(url?: string | null): boolean {
  if (!url) return true; // optional
  return isSafeExternalHttpsUrl(url) || isSafeInlineImageDataUrl(url);
}

/**
 * Compresses an uploaded screenshot image client-side into a Spark-safe JPEG/WebP data URL
 * (max width 1200px, <= 240KB base64) so image attachments work reliably on Spark Firestore
 * without requiring a paid Blaze Storage bucket.
 */
export async function compressImageFileToDataUrl(file: File): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP image.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image file is too large (maximum 10 MB before compression).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('The selected file is not a valid image.'));
    el.src = rawDataUrl;
  });

  const maxDimension = 1200;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxDimension || height > maxDimension) {
    const scale = maxDimension / Math.max(width, height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is not supported in this browser.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.78;
  let output = canvas.toDataURL('image/jpeg', quality);
  while (output.length > 240_000 && quality > 0.35) {
    quality -= 0.12;
    output = canvas.toDataURL('image/jpeg', quality);
  }

  if (output.length > 270_000) {
    const smallerCanvas = document.createElement('canvas');
    smallerCanvas.width = Math.max(1, Math.round(width * 0.65));
    smallerCanvas.height = Math.max(1, Math.round(height * 0.65));
    const sCtx = smallerCanvas.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(img, 0, 0, smallerCanvas.width, smallerCanvas.height);
      output = smallerCanvas.toDataURL('image/jpeg', 0.65);
    }
  }

  if (!isSafeInlineImageDataUrl(output)) {
    throw new Error('Could not compress image to fit within attachment limits. Try a smaller screenshot or share an HTTPS link.');
  }

  return output;
}

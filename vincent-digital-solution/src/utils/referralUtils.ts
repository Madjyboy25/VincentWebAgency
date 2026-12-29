import type { Timestamp } from 'firebase/firestore';
import { ADMIN_EMAIL, CLIENT_DISCOUNT_RATE, COMMISSION_RATE } from '../firebase/config';
import type {
  ClientPaymentStatus,
  ProjectStatus,
  ReferralPricingBreakdown,
  UserProfile,
} from '../types/referral';

export const SHORT_REFERRAL_CODE_REGEX = /^[A-Z]{2}\d{4}$/;

export function isValidShortReferralCode(code?: string | null): boolean {
  if (!code) return false;
  return SHORT_REFERRAL_CODE_REGEX.test(code.trim());
}

export function isLegacyReferralCode(code?: string | null, uid?: string): boolean {
  if (!code) return false;
  const trimmed = code.trim();
  if (isValidShortReferralCode(trimmed)) return false;
  if (uid && trimmed === uid) return true;
  return trimmed.length > 0;
}

export function normalizeInitial(name: string): string {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  const match = cleaned.match(/[A-Za-z]/);
  return match ? match[0].toUpperCase() : 'X';
}

export function generateCandidateReferralCode(firstName: string, lastName: string): string {
  const firstInitial = normalizeInitial(firstName);
  const lastInitial = normalizeInitial(lastName);

  let randomNum: number;
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    randomNum = buffer[0] % 10000;
  } else {
    randomNum = Math.floor(Math.random() * 10000);
  }

  const digits = String(randomNum).padStart(4, '0');
  return `${firstInitial}${lastInitial}${digits}`;
}

export function normalizeBusinessDedupeKey(businessName: string): string {
  const normalized = businessName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return normalized ? `biz_${normalized}` : '';
}

export function normalizeEmailDedupeKey(email?: string): string {
  if (!email) return '';
  const cleaned = email.trim().toLowerCase();
  if (!cleaned) return '';
  const safe = cleaned.replace(/[^a-z0-9@._+-]/g, '').replace(/\//g, '_').slice(0, 140);
  return safe ? `email_${safe}` : '';
}

export function normalizePhoneDedupeKey(phone?: string): string {
  if (!phone) return '';
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) {
    digits = digits.slice(1);
  }
  if (digits.length < 7) return '';
  return `phone_${digits.slice(0, 20)}`;
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

export function isProfileComplete(profile: UserProfile | null): boolean {
  if (!profile) return false;
  return Boolean(
    profile.firstName?.trim() &&
      profile.lastName?.trim() &&
      profile.country?.trim()
  );
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts) return 'Just now';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts as unknown as string);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return '—';
  }
}

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function parseProjectPriceInput(raw: string): number | null {
  const cleaned = raw.replace(/[$,\s]/g, '').trim();
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1_000_000) return null;
  return roundCurrency(parsed);
}

export function calculateReferralPricing(rawOriginalPrice: number): ReferralPricingBreakdown {
  if (!Number.isFinite(rawOriginalPrice) || rawOriginalPrice <= 0) {
    return {
      originalProjectPrice: 0,
      clientDiscountRate: CLIENT_DISCOUNT_RATE,
      clientDiscountAmount: 0,
      finalClientPrice: 0,
      commissionRate: COMMISSION_RATE,
      commissionAmount: 0,
    };
  }

  const originalCents = Math.round(roundCurrency(rawOriginalPrice) * 100);
  const discountCents = Math.round(originalCents * CLIENT_DISCOUNT_RATE);
  const finalCents = originalCents - discountCents;
  const commissionCents = Math.round(originalCents * COMMISSION_RATE);

  return {
    originalProjectPrice: originalCents / 100,
    clientDiscountRate: CLIENT_DISCOUNT_RATE,
    clientDiscountAmount: discountCents / 100,
    finalClientPrice: finalCents / 100,
    commissionRate: COMMISSION_RATE,
    commissionAmount: commissionCents / 100,
  };
}

export function isLegacyFlatRewardRecord(record: {
  originalProjectPrice?: number;
}): boolean {
  return !(typeof record.originalProjectPrice === 'number' && record.originalProjectPrice > 0);
}

export function getEffectiveCommission(record: {
  status?: string;
  commissionAmount?: number;
  rewardAmount?: number;
}): number {
  if (record.status === 'rejected') return 0;
  if (typeof record.commissionAmount === 'number' && Number.isFinite(record.commissionAmount)) {
    return roundCurrency(record.commissionAmount);
  }
  if (typeof record.rewardAmount === 'number' && Number.isFinite(record.rewardAmount)) {
    return roundCurrency(record.rewardAmount);
  }
  return 0;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatProjectStatus(status?: ProjectStatus): string {
  switch (status) {
    case 'completed':
      return 'Completed';
    case 'in_progress':
      return 'In Progress';
    case 'not_started':
      return 'Not Started';
    default:
      return 'Not Started';
  }
}

export function formatClientPaymentStatus(status?: ClientPaymentStatus): string {
  return status === 'paid' ? 'Paid in Full' : 'Unpaid';
}

export function formatFirebaseError(error: unknown): string {
  if (error instanceof Error && error.name === 'ReferralAppError') {
    return error.message;
  }

  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please sign in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password with at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your internet connection and try again.';
    case 'permission-denied':
    case 'firestore/permission-denied':
      return 'You do not have permission to perform this action. If you recently verified your email, refresh your verification status or ensure the latest Firestore Security Rules are published.';
    case 'unavailable':
    case 'firestore/unavailable':
      return 'Service is temporarily unavailable. Please try again in a moment.';
    default:
      if (error instanceof Error && error.message && !error.message.includes('FirebaseError')) {
        return error.message;
      }
      return 'Something went wrong while saving your request. Please try again.';
  }
}

export class ReferralAppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReferralAppError';
  }
}

export const COUNTRIES: string[] = [
  'United States',
  'Canada',
  'United Kingdom',
  'Haiti',
  'Dominican Republic',
  'Mexico',
  'France',
  'Jamaica',
  'Bahamas',
  'Brazil',
  'Colombia',
  'Germany',
  'Spain',
  'Italy',
  'Portugal',
  'Netherlands',
  'Belgium',
  'Switzerland',
  'Australia',
  'New Zealand',
  'India',
  'Philippines',
  'Nigeria',
  'Ghana',
  'South Africa',
  'Kenya',
  'Japan',
  'South Korea',
  'Singapore',
  'United Arab Emirates',
  'Argentina',
  'Chile',
  'Peru',
  'Ecuador',
  'Guatemala',
  'Honduras',
  'El Salvador',
  'Costa Rica',
  'Panama',
  'Trinidad and Tobago',
  'Barbados',
  'Guyana',
  'Ireland',
  'Sweden',
  'Norway',
  'Denmark',
  'Poland',
  'Ukraine',
  'Turkey',
  'Israel',
  'Saudi Arabia',
  'Egypt',
  'Morocco',
  'Vietnam',
  'Thailand',
  'Indonesia',
  'Malaysia',
  'China',
  'Taiwan',
  'Other',
];

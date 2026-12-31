import type { Timestamp } from 'firebase/firestore';

export type ReferralStatus = 'pending' | 'approved' | 'rejected';
export type PaymentStatus = 'pending' | 'paid' | 'not_eligible';
export type ProjectStatus = 'not_started' | 'in_progress' | 'completed';
export type ClientPaymentStatus = 'unpaid' | 'paid';
export type RewardTransactionType = 'approved' | 'paid';

export interface UserProfile {
  uid: string;
  firstName?: string;
  lastName?: string;
  fullName: string;
  email: string;
  country?: string;
  referralCode: string;
  legacyReferralCode?: string;
  referralCodeMigratedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ReferralCodeRecord {
  uid: string;
  createdAt?: Timestamp | null;
  isLegacy?: boolean;
  replacedBy?: string;
}

export interface ReferralPricingBreakdown {
  originalProjectPrice: number;
  clientDiscountRate: number;
  clientDiscountAmount: number;
  finalClientPrice: number;
  commissionRate: number;
  commissionAmount: number;
}

export interface ReferralRecord {
  id: string;
  referralCode: string;
  referrerId: string;
  referrerFirstName: string;
  referrerLastName: string;
  referrerName: string;
  referrerEmail: string;
  referrerCountry: string;
  referredBusinessName: string;
  businessOwnerName: string;
  businessOwnerEmail: string;
  businessOwnerPhone: string;
  businessDedupeKey: string;
  ownerEmailDedupeKey: string;
  ownerPhoneDedupeKey: string;
  // Percentage-based pricing & commission fields (optional on legacy historical $50 records)
  originalProjectPrice?: number;
  clientDiscountRate?: number;
  clientDiscountAmount?: number;
  finalClientPrice?: number;
  commissionRate?: number;
  commissionAmount?: number;
  // Project completion & client payment preconditions
  projectStatus?: ProjectStatus;
  clientPaymentStatus?: ClientPaymentStatus;
  completedAt?: Timestamp | null;
  clientPaidAt?: Timestamp | null;
  priceUpdatedAt?: Timestamp | null;
  priceUpdatedBy?: string;
  // Referral approval & commission payout fields
  status: ReferralStatus;
  rewardAmount: number;
  paymentStatus: PaymentStatus;
  rejectionReason: string;
  createdAt?: Timestamp | null;
  approvedAt?: Timestamp | null;
  rejectedAt?: Timestamp | null;
  paidAt?: Timestamp | null;
  paymentMethod: string;
  transactionReference: string;
  approvedBy: string;
  rejectedBy: string;
  paidBy: string;
  migratedFromCode?: string;
}

export interface ReferralViewItem {
  id: string;
  referralCode: string;
  businessName: string;
  businessOwnerName: string;
  originalProjectPrice?: number;
  commissionAmount?: number;
  rewardAmount: number;
  projectStatus?: ProjectStatus;
  clientPaymentStatus?: ClientPaymentStatus;
  status: ReferralStatus;
  paymentStatus: PaymentStatus;
  rejectionReason?: string;
  createdAt?: Timestamp | null;
  completedAt?: Timestamp | null;
  clientPaidAt?: Timestamp | null;
  approvedAt?: Timestamp | null;
  rejectedAt?: Timestamp | null;
  paidAt?: Timestamp | null;
}

export interface RewardTransaction {
  id: string;
  referralId: string;
  referrerId: string;
  amount: number;
  transactionType: RewardTransactionType;
  createdAt?: Timestamp | null;
  createdBy: string;
}

export interface VerifiedReferrerResult {
  valid: boolean;
  code: string;
  referrer?: UserProfile;
  isLegacyCode?: boolean;
  error?: string;
}

export interface RegisterReferralInput {
  referralCode: string;
  referrer: UserProfile;
  referredBusinessName: string;
  businessOwnerName: string;
  businessOwnerEmail?: string;
  businessOwnerPhone?: string;
  originalProjectPrice: number;
}

export interface MarkPaidInput {
  paymentMethod?: string;
  transactionReference?: string;
}

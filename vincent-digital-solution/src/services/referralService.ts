import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import type {
  ClientPaymentStatus,
  MarkPaidInput,
  ProjectStatus,
  ReferralRecord,
  ReferralViewItem,
  RegisterReferralInput,
  RewardTransaction,
  UserProfile,
  VerifiedReferrerResult,
} from '../types/referral';
import {
  calculateReferralPricing,
  generateCandidateReferralCode,
  getEffectiveCommission,
  isValidShortReferralCode,
  normalizeBusinessDedupeKey,
  normalizeEmailDedupeKey,
  normalizePhoneDedupeKey,
  ReferralAppError,
} from '../utils/referralUtils';

const MAX_CODE_ATTEMPTS = 15;

export async function createUserProfileWithUniqueCode(params: {
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  country: string;
}): Promise<UserProfile> {
  const firstName = params.firstName.trim();
  const lastName = params.lastName.trim();
  const fullName = `${firstName} ${lastName}`.trim();
  const email = params.email.trim();
  const country = params.country.trim();

  if (!firstName || !lastName || !country) {
    throw new ReferralAppError('Please enter your first name, last name, and country of residence.');
  }

  const userRef = doc(db, 'users', params.uid);

  // Protect existing users: if profile already exists, never overwrite it.
  const existingSnap = await getDoc(userRef);
  if (existingSnap.exists()) {
    return existingSnap.data() as UserProfile;
  }

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const candidateCode = generateCandidateReferralCode(firstName, lastName);
    const codeRef = doc(db, 'referralCodes', candidateCode);

    try {
      const created = await runTransaction(db, async (tx) => {
        const freshUser = await tx.get(userRef);
        if (freshUser.exists()) {
          return freshUser.data() as UserProfile;
        }

        const codeSnap = await tx.get(codeRef);
        if (codeSnap.exists()) {
          throw new Error('CODE_COLLISION');
        }

        tx.set(codeRef, {
          uid: params.uid,
          createdAt: serverTimestamp(),
        });

        const profileData = {
          uid: params.uid,
          firstName,
          lastName,
          fullName,
          email,
          country,
          referralCode: candidateCode,
          createdAt: serverTimestamp(),
        };

        tx.set(userRef, profileData);
        return profileData as unknown as UserProfile;
      });

      return created;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';

      const isCollision =
        message === 'CODE_COLLISION' ||
        ((code === 'permission-denied' || code === 'already-exists') &&
          attempt < MAX_CODE_ATTEMPTS - 1);

      if (isCollision) {
        continue;
      }
      throw err;
    }
  }

  throw new ReferralAppError(
    'We could not reserve a unique referral code right now. Please try again.'
  );
}

export async function updateUserProfile(params: {
  uid: string;
  firstName: string;
  lastName: string;
  country: string;
}): Promise<void> {
  const firstName = params.firstName.trim();
  const lastName = params.lastName.trim();
  const country = params.country.trim();

  if (!firstName || !lastName) {
    throw new ReferralAppError('Please enter both your first name and last name.');
  }
  if (!country) {
    throw new ReferralAppError('Please select your country of residence.');
  }

  const fullName = `${firstName} ${lastName}`.trim();
  const userRef = doc(db, 'users', params.uid);

  // Only update editable profile fields; never modify uid, email, referralCode, or createdAt.
  await updateDoc(userRef, {
    firstName,
    lastName,
    fullName,
    country,
    updatedAt: serverTimestamp(),
  });
}

export async function verifyReferralCode(rawInput: string): Promise<VerifiedReferrerResult> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      code: '',
      error: 'Please enter a referral code to verify.',
    };
  }

  const upperCode = trimmed.toUpperCase();
  const candidateKeys = isValidShortReferralCode(upperCode)
    ? [upperCode]
    : [trimmed, upperCode].filter((v, idx, arr) => arr.indexOf(v) === idx);

  for (const key of candidateKeys) {
    const codeSnap = await getDoc(doc(db, 'referralCodes', key));
    if (codeSnap.exists()) {
      const codeData = codeSnap.data() as {
        uid?: string;
        isLegacy?: boolean;
        replacedBy?: string;
      };
      if (!codeData.uid) {
        return {
          valid: false,
          code: key,
          error: 'Referral code record is incomplete and cannot be verified.',
        };
      }

      const userSnap = await getDoc(doc(db, 'users', codeData.uid));
      if (!userSnap.exists()) {
        return {
          valid: false,
          code: key,
          error: 'No user profile was found for this referral code.',
        };
      }

      const referrer = userSnap.data() as UserProfile;
      return {
        valid: true,
        code: referrer.referralCode || key,
        referrer,
        isLegacyCode: Boolean(codeData.isLegacy) || !isValidShortReferralCode(referrer.referralCode),
      };
    }
  }

  // Fallback for unmigrated legacy accounts whose referralCode was stored as their Firebase UID
  const legacyUserSnap = await getDoc(doc(db, 'users', trimmed));
  if (legacyUserSnap.exists()) {
    const legacyUser = legacyUserSnap.data() as UserProfile;
    if (legacyUser.referralCode === trimmed) {
      return {
        valid: true,
        code: legacyUser.referralCode,
        referrer: legacyUser,
        isLegacyCode: true,
      };
    }
  }

  return {
    valid: false,
    code: trimmed,
    error: 'Invalid referral code. No registered user matches this code.',
  };
}

function buildFallbackReferralView(
  referralId: string,
  referral: ReferralRecord,
  overrides: Partial<ReferralViewItem> = {}
) {
  const commission = getEffectiveCommission(referral);
  const base: Record<string, unknown> = {
    id: referralId,
    referralCode: referral.referralCode,
    businessName: referral.referredBusinessName,
    businessOwnerName: referral.businessOwnerName,
    status: referral.status,
    commissionAmount: commission,
    rewardAmount: commission,
    projectStatus: referral.projectStatus || 'not_started',
    clientPaymentStatus: referral.clientPaymentStatus || 'unpaid',
    paymentStatus: referral.paymentStatus,
    createdAt: referral.createdAt || serverTimestamp(),
    completedAt: referral.completedAt ?? null,
    clientPaidAt: referral.clientPaidAt ?? null,
    approvedAt: referral.approvedAt ?? null,
    paidAt: referral.paidAt ?? null,
    ...overrides,
  };

  if (typeof referral.originalProjectPrice === 'number' && referral.originalProjectPrice > 0) {
    base.originalProjectPrice = referral.originalProjectPrice;
  }

  return base;
}

export async function registerReferral(
  adminUid: string,
  input: RegisterReferralInput
): Promise<string> {
  const referredBusinessName = input.referredBusinessName.trim();
  const businessOwnerName = input.businessOwnerName.trim();
  const businessOwnerEmail = (input.businessOwnerEmail || '').trim().toLowerCase();
  const businessOwnerPhone = (input.businessOwnerPhone || '').trim();

  if (!referredBusinessName) {
    throw new ReferralAppError('Referred Business Name is required.');
  }
  if (!businessOwnerName) {
    throw new ReferralAppError("Business Owner's Full Name is required.");
  }
  if (
    typeof input.originalProjectPrice !== 'number' ||
    !Number.isFinite(input.originalProjectPrice) ||
    input.originalProjectPrice <= 0 ||
    input.originalProjectPrice > 1_000_000
  ) {
    throw new ReferralAppError(
      'Please enter a valid Original Project Price greater than $0.00.'
    );
  }

  const pricing = calculateReferralPricing(input.originalProjectPrice);

  const businessDedupeKey = normalizeBusinessDedupeKey(referredBusinessName);
  if (!businessDedupeKey) {
    throw new ReferralAppError('Please enter a valid business name.');
  }
  const ownerEmailDedupeKey = normalizeEmailDedupeKey(businessOwnerEmail);
  const ownerPhoneDedupeKey = normalizePhoneDedupeKey(businessOwnerPhone);

  const referrerEmailLower = (input.referrer.email || '').trim().toLowerCase();
  if (businessOwnerEmail && referrerEmailLower && businessOwnerEmail === referrerEmailLower) {
    throw new ReferralAppError(
      'Self-referral blocked: the business owner email matches the referrer email.'
    );
  }

  const referrerFullNameLower = (
    input.referrer.fullName ||
    `${input.referrer.firstName || ''} ${input.referrer.lastName || ''}`
  )
    .trim()
    .toLowerCase();

  if (
    !businessOwnerEmail &&
    referrerFullNameLower &&
    businessOwnerName.toLowerCase() === referrerFullNameLower
  ) {
    throw new ReferralAppError(
      'Self-referral blocked: a member cannot refer themselves as the business owner.'
    );
  }

  const referralRef = doc(collection(db, 'referrals'));
  const referrerRef = doc(db, 'users', input.referrer.uid);
  const viewRef = doc(db, 'referralViews', input.referrer.uid, 'items', referralRef.id);
  const bizDedupeRef = doc(db, 'referralDedupe', businessDedupeKey);
  const emailDedupeRef = ownerEmailDedupeKey
    ? doc(db, 'referralDedupe', ownerEmailDedupeKey)
    : null;
  const phoneDedupeRef = ownerPhoneDedupeKey
    ? doc(db, 'referralDedupe', ownerPhoneDedupeKey)
    : null;

  await runTransaction(db, async (tx) => {
    const referrerSnap = await tx.get(referrerRef);
    if (!referrerSnap.exists()) {
      throw new ReferralAppError('The referrer account no longer exists.');
    }
    const freshReferrer = referrerSnap.data() as UserProfile;

    const bizDedupeSnap = await tx.get(bizDedupeRef);
    if (bizDedupeSnap.exists()) {
      throw new ReferralAppError(
        `Duplicate business detected: "${referredBusinessName}" has already been registered in the referral program.`
      );
    }

    if (emailDedupeRef) {
      const emailDedupeSnap = await tx.get(emailDedupeRef);
      if (emailDedupeSnap.exists()) {
        throw new ReferralAppError(
          `Duplicate referral detected: a referral with owner email "${businessOwnerEmail}" already exists.`
        );
      }
    }

    if (phoneDedupeRef) {
      const phoneDedupeSnap = await tx.get(phoneDedupeRef);
      if (phoneDedupeSnap.exists()) {
        throw new ReferralAppError(
          `Duplicate referral detected: a referral with phone number "${businessOwnerPhone}" already exists.`
        );
      }
    }

    const activeCode = freshReferrer.referralCode || input.referralCode;
    const referrerFirstName = freshReferrer.firstName || '';
    const referrerLastName = freshReferrer.lastName || '';
    const referrerName =
      freshReferrer.fullName || `${referrerFirstName} ${referrerLastName}`.trim();

    tx.set(referralRef, {
      referralCode: activeCode,
      referrerId: freshReferrer.uid,
      referrerFirstName,
      referrerLastName,
      referrerName,
      referrerEmail: freshReferrer.email || '',
      referrerCountry: freshReferrer.country || '',
      referredBusinessName,
      businessOwnerName,
      businessOwnerEmail,
      businessOwnerPhone,
      businessDedupeKey,
      ownerEmailDedupeKey,
      ownerPhoneDedupeKey,
      originalProjectPrice: pricing.originalProjectPrice,
      clientDiscountRate: pricing.clientDiscountRate,
      clientDiscountAmount: pricing.clientDiscountAmount,
      finalClientPrice: pricing.finalClientPrice,
      commissionRate: pricing.commissionRate,
      commissionAmount: pricing.commissionAmount,
      projectStatus: 'not_started',
      clientPaymentStatus: 'unpaid',
      completedAt: null,
      clientPaidAt: null,
      status: 'pending',
      rewardAmount: pricing.commissionAmount,
      paymentStatus: 'pending',
      rejectionReason: '',
      createdAt: serverTimestamp(),
      approvedAt: null,
      rejectedAt: null,
      paidAt: null,
      paymentMethod: '',
      transactionReference: '',
      approvedBy: '',
      rejectedBy: '',
      paidBy: '',
    });

    // Privacy-safe user projection: strictly excludes businessOwnerEmail & businessOwnerPhone
    tx.set(viewRef, {
      id: referralRef.id,
      referralCode: activeCode,
      businessName: referredBusinessName,
      businessOwnerName,
      originalProjectPrice: pricing.originalProjectPrice,
      commissionAmount: pricing.commissionAmount,
      rewardAmount: pricing.commissionAmount,
      projectStatus: 'not_started',
      clientPaymentStatus: 'unpaid',
      status: 'pending',
      paymentStatus: 'pending',
      createdAt: serverTimestamp(),
      completedAt: null,
      clientPaidAt: null,
      approvedAt: null,
      paidAt: null,
    });

    tx.set(bizDedupeRef, {
      referralId: referralRef.id,
      type: 'business',
      referrerId: freshReferrer.uid,
      createdAt: serverTimestamp(),
      createdBy: adminUid,
    });

    if (emailDedupeRef) {
      tx.set(emailDedupeRef, {
        referralId: referralRef.id,
        type: 'email',
        referrerId: freshReferrer.uid,
        createdAt: serverTimestamp(),
        createdBy: adminUid,
      });
    }

    if (phoneDedupeRef) {
      tx.set(phoneDedupeRef, {
        referralId: referralRef.id,
        type: 'phone',
        referrerId: freshReferrer.uid,
        createdAt: serverTimestamp(),
        createdBy: adminUid,
      });
    }
  });

  return referralRef.id;
}

export async function updatePendingReferralPrice(
  adminUid: string,
  referralId: string,
  newOriginalProjectPrice: number
): Promise<void> {
  if (
    typeof newOriginalProjectPrice !== 'number' ||
    !Number.isFinite(newOriginalProjectPrice) ||
    newOriginalProjectPrice <= 0 ||
    newOriginalProjectPrice > 1_000_000
  ) {
    throw new ReferralAppError(
      'Please enter a valid Original Project Price greater than $0.00.'
    );
  }

  const pricing = calculateReferralPricing(newOriginalProjectPrice);
  const referralRef = doc(db, 'referrals', referralId);

  await runTransaction(db, async (tx) => {
    const referralSnap = await tx.get(referralRef);
    if (!referralSnap.exists()) {
      throw new ReferralAppError('Referral record not found.');
    }
    const referral = referralSnap.data() as ReferralRecord;

    if (referral.status !== 'pending') {
      throw new ReferralAppError(
        'Project pricing can only be updated while the referral is still pending approval.'
      );
    }

    const viewRef = doc(db, 'referralViews', referral.referrerId, 'items', referralId);
    const viewSnap = await tx.get(viewRef);

    tx.update(referralRef, {
      originalProjectPrice: pricing.originalProjectPrice,
      clientDiscountRate: pricing.clientDiscountRate,
      clientDiscountAmount: pricing.clientDiscountAmount,
      finalClientPrice: pricing.finalClientPrice,
      commissionRate: pricing.commissionRate,
      commissionAmount: pricing.commissionAmount,
      rewardAmount: pricing.commissionAmount,
      priceUpdatedAt: serverTimestamp(),
      priceUpdatedBy: adminUid,
    });

    if (viewSnap.exists()) {
      tx.update(viewRef, {
        originalProjectPrice: pricing.originalProjectPrice,
        commissionAmount: pricing.commissionAmount,
        rewardAmount: pricing.commissionAmount,
      });
    } else {
      tx.set(
        viewRef,
        buildFallbackReferralView(referralId, referral, {
          originalProjectPrice: pricing.originalProjectPrice,
          commissionAmount: pricing.commissionAmount,
          rewardAmount: pricing.commissionAmount,
        })
      );
    }
  });
}

export async function updateReferralProjectStatus(
  referralId: string,
  projectStatus: ProjectStatus
): Promise<void> {
  const referralRef = doc(db, 'referrals', referralId);

  await runTransaction(db, async (tx) => {
    const referralSnap = await tx.get(referralRef);
    if (!referralSnap.exists()) {
      throw new ReferralAppError('Referral record not found.');
    }
    const referral = referralSnap.data() as ReferralRecord;

    if (referral.status !== 'pending') {
      throw new ReferralAppError(
        'Project status can only be changed while the referral is pending.'
      );
    }

    const viewRef = doc(db, 'referralViews', referral.referrerId, 'items', referralId);
    const viewSnap = await tx.get(viewRef);
    const completedAtValue = projectStatus === 'completed' ? serverTimestamp() : null;

    tx.update(referralRef, {
      projectStatus,
      completedAt: completedAtValue,
    });

    if (viewSnap.exists()) {
      tx.update(viewRef, {
        projectStatus,
        completedAt: completedAtValue,
      });
    } else {
      tx.set(
        viewRef,
        buildFallbackReferralView(referralId, referral, {
          projectStatus,
          completedAt: completedAtValue as unknown as null,
        })
      );
    }
  });
}

export async function updateReferralClientPaymentStatus(
  referralId: string,
  clientPaymentStatus: ClientPaymentStatus
): Promise<void> {
  const referralRef = doc(db, 'referrals', referralId);

  await runTransaction(db, async (tx) => {
    const referralSnap = await tx.get(referralRef);
    if (!referralSnap.exists()) {
      throw new ReferralAppError('Referral record not found.');
    }
    const referral = referralSnap.data() as ReferralRecord;

    if (referral.status !== 'pending') {
      throw new ReferralAppError(
        'Client payment status can only be changed while the referral is pending.'
      );
    }

    const viewRef = doc(db, 'referralViews', referral.referrerId, 'items', referralId);
    const viewSnap = await tx.get(viewRef);
    const clientPaidAtValue = clientPaymentStatus === 'paid' ? serverTimestamp() : null;

    tx.update(referralRef, {
      clientPaymentStatus,
      clientPaidAt: clientPaidAtValue,
    });

    if (viewSnap.exists()) {
      tx.update(viewRef, {
        clientPaymentStatus,
        clientPaidAt: clientPaidAtValue,
      });
    } else {
      tx.set(
        viewRef,
        buildFallbackReferralView(referralId, referral, {
          clientPaymentStatus,
          clientPaidAt: clientPaidAtValue as unknown as null,
        })
      );
    }
  });
}

export async function approveReferral(adminUid: string, referralId: string): Promise<void> {
  const referralRef = doc(db, 'referrals', referralId);
  const txLedgerRef = doc(db, 'rewardTransactions', `${referralId}_approved`);

  await runTransaction(db, async (tx) => {
    const referralSnap = await tx.get(referralRef);
    if (!referralSnap.exists()) {
      throw new ReferralAppError('Referral record not found.');
    }
    const referral = referralSnap.data() as ReferralRecord;

    if (referral.status === 'approved') {
      throw new ReferralAppError('This referral has already been approved.');
    }
    if (referral.status === 'rejected') {
      throw new ReferralAppError('Rejected referrals cannot be approved directly.');
    }

    // Strict two-condition approval gate
    if (referral.projectStatus !== 'completed') {
      throw new ReferralAppError(
        'Cannot approve referral yet: the website project must be marked as Completed first.'
      );
    }
    if (referral.clientPaymentStatus !== 'paid') {
      throw new ReferralAppError(
        'Cannot approve referral yet: full discounted client payment must be confirmed first.'
      );
    }

    const existingLedger = await tx.get(txLedgerRef);
    if (existingLedger.exists()) {
      throw new ReferralAppError('An approval commission transaction already exists for this referral.');
    }

    // Preserve exact 10% commission of original project price (or legacy fixed reward for historical pending items)
    const approvedCommission =
      typeof referral.originalProjectPrice === 'number' && referral.originalProjectPrice > 0
        ? calculateReferralPricing(referral.originalProjectPrice).commissionAmount
        : getEffectiveCommission(referral);

    if (approvedCommission <= 0) {
      throw new ReferralAppError(
        'Cannot approve referral without a valid project price and calculated commission amount.'
      );
    }

    const viewRef = doc(db, 'referralViews', referral.referrerId, 'items', referralId);
    const viewSnap = await tx.get(viewRef);

    tx.update(referralRef, {
      status: 'approved',
      commissionAmount: approvedCommission,
      rewardAmount: approvedCommission,
      paymentStatus: 'pending',
      approvedAt: serverTimestamp(),
      approvedBy: adminUid,
    });

    if (viewSnap.exists()) {
      tx.update(viewRef, {
        status: 'approved',
        commissionAmount: approvedCommission,
        rewardAmount: approvedCommission,
        paymentStatus: 'pending',
        approvedAt: serverTimestamp(),
      });
    } else {
      tx.set(
        viewRef,
        buildFallbackReferralView(referralId, referral, {
          status: 'approved',
          commissionAmount: approvedCommission,
          rewardAmount: approvedCommission,
          paymentStatus: 'pending',
          approvedAt: serverTimestamp() as unknown as null,
          paidAt: null,
        })
      );
    }

    tx.set(txLedgerRef, {
      referralId,
      referrerId: referral.referrerId,
      amount: approvedCommission,
      transactionType: 'approved',
      createdAt: serverTimestamp(),
      createdBy: adminUid,
    });
  });
}

export async function rejectReferral(
  adminUid: string,
  referralId: string,
  rejectionReason: string
): Promise<void> {
  const trimmedReason = rejectionReason.trim().slice(0, 500);
  if (trimmedReason.length < 3) {
    throw new ReferralAppError(
      'Please enter why this referral is being cancelled (at least 3 characters).'
    );
  }

  const referralRef = doc(db, 'referrals', referralId);

  await runTransaction(db, async (tx) => {
    const referralSnap = await tx.get(referralRef);
    if (!referralSnap.exists()) {
      throw new ReferralAppError('Referral record not found.');
    }
    const referral = referralSnap.data() as ReferralRecord;

    if (referral.status !== 'pending') {
      throw new ReferralAppError('Only pending referrals can be cancelled/rejected.');
    }

    const viewRef = doc(db, 'referralViews', referral.referrerId, 'items', referralId);
    const viewSnap = await tx.get(viewRef);

    tx.update(referralRef, {
      status: 'rejected',
      commissionAmount: 0,
      rewardAmount: 0,
      paymentStatus: 'not_eligible',
      rejectionReason: trimmedReason,
      rejectedAt: serverTimestamp(),
      rejectedBy: adminUid,
    });

    if (viewSnap.exists()) {
      tx.update(viewRef, {
        status: 'rejected',
        commissionAmount: 0,
        rewardAmount: 0,
        paymentStatus: 'not_eligible',
        rejectionReason: trimmedReason,
        rejectedAt: serverTimestamp(),
      });
    } else {
      tx.set(
        viewRef,
        buildFallbackReferralView(referralId, referral, {
          status: 'rejected',
          commissionAmount: 0,
          rewardAmount: 0,
          paymentStatus: 'not_eligible',
          rejectionReason: trimmedReason,
          approvedAt: null,
          rejectedAt: serverTimestamp() as unknown as null,
          paidAt: null,
        })
      );
    }
  });
}

export async function notifyReferrerEmail(
  idToken: string,
  params: { event: 'registered' | 'approved' | 'rejected'; referralId: string }
): Promise<boolean> {
  try {
    const response = await fetch('/api/referrals/notify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(params),
    });
    return response.ok;
  } catch (err) {
    console.error('notifyReferrerEmail error:', err);
    return false;
  }
}

export async function markReferralAsPaid(
  adminUid: string,
  referralId: string,
  input: MarkPaidInput = {}
): Promise<void> {
  const referralRef = doc(db, 'referrals', referralId);
  const txLedgerRef = doc(db, 'rewardTransactions', `${referralId}_paid`);

  await runTransaction(db, async (tx) => {
    const referralSnap = await tx.get(referralRef);
    if (!referralSnap.exists()) {
      throw new ReferralAppError('Referral record not found.');
    }
    const referral = referralSnap.data() as ReferralRecord;

    if (referral.status !== 'approved') {
      throw new ReferralAppError('Only approved referrals can be marked as paid.');
    }
    if (referral.paymentStatus === 'paid') {
      throw new ReferralAppError('This referral commission has already been marked as paid.');
    }

    const payoutAmount = getEffectiveCommission(referral);
    if (payoutAmount <= 0) {
      throw new ReferralAppError('This referral does not have a valid approved commission amount.');
    }

    const existingLedger = await tx.get(txLedgerRef);
    if (existingLedger.exists()) {
      throw new ReferralAppError('A payment transaction already exists for this referral.');
    }

    const viewRef = doc(db, 'referralViews', referral.referrerId, 'items', referralId);
    const viewSnap = await tx.get(viewRef);

    tx.update(referralRef, {
      paymentStatus: 'paid',
      paidAt: serverTimestamp(),
      paidBy: adminUid,
      paymentMethod: (input.paymentMethod || '').trim().slice(0, 80),
      transactionReference: (input.transactionReference || '').trim().slice(0, 120),
    });

    if (viewSnap.exists()) {
      tx.update(viewRef, {
        paymentStatus: 'paid',
        paidAt: serverTimestamp(),
      });
    } else {
      tx.set(
        viewRef,
        buildFallbackReferralView(referralId, referral, {
          status: 'approved',
          commissionAmount: payoutAmount,
          rewardAmount: payoutAmount,
          paymentStatus: 'paid',
          approvedAt: referral.approvedAt || (serverTimestamp() as unknown as null),
          paidAt: serverTimestamp() as unknown as null,
        })
      );
    }

    tx.set(txLedgerRef, {
      referralId,
      referrerId: referral.referrerId,
      amount: payoutAmount,
      transactionType: 'paid',
      createdAt: serverTimestamp(),
      createdBy: adminUid,
    });
  });
}

export async function migrateLegacyUserReferralCode(
  targetUser: UserProfile
): Promise<{ oldCode: string; newCode: string }> {
  if (isValidShortReferralCode(targetUser.referralCode)) {
    throw new ReferralAppError('This user already has a valid short referral code.');
  }

  const firstName = (targetUser.firstName || '').trim();
  const lastName = (targetUser.lastName || '').trim();
  if (!firstName || !lastName) {
    throw new ReferralAppError(
      'Cannot migrate code yet: this user must complete their First Name and Last Name first so we do not guess how to split their full name.'
    );
  }

  const userRef = doc(db, 'users', targetUser.uid);

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const newCode = generateCandidateReferralCode(firstName, lastName);
    const newCodeRef = doc(db, 'referralCodes', newCode);

    try {
      const result = await runTransaction(db, async (tx) => {
        const freshUserSnap = await tx.get(userRef);
        if (!freshUserSnap.exists()) {
          throw new ReferralAppError('User profile not found.');
        }
        const freshUser = freshUserSnap.data() as UserProfile;
        const oldCode = freshUser.referralCode || freshUser.uid;

        if (isValidShortReferralCode(oldCode)) {
          throw new ReferralAppError('This user already has a valid short referral code.');
        }

        const newCodeSnap = await tx.get(newCodeRef);
        if (newCodeSnap.exists()) {
          throw new Error('CODE_COLLISION');
        }

        const oldCodeRef = doc(db, 'referralCodes', oldCode);
        const oldCodeSnap = await tx.get(oldCodeRef);

        tx.set(newCodeRef, {
          uid: targetUser.uid,
          createdAt: serverTimestamp(),
        });

        // Preserve legacy mapping so historical referral lookups continue resolving cleanly
        if (oldCodeSnap.exists()) {
          tx.update(oldCodeRef, {
            isLegacy: true,
            replacedBy: newCode,
          });
        } else {
          tx.set(oldCodeRef, {
            uid: targetUser.uid,
            isLegacy: true,
            replacedBy: newCode,
            createdAt: serverTimestamp(),
          });
        }

        tx.update(userRef, {
          referralCode: newCode,
          legacyReferralCode: oldCode,
          referralCodeMigratedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        return { oldCode, newCode };
      });

      return result;
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'CODE_COLLISION') {
        continue;
      }
      throw err;
    }
  }

  throw new ReferralAppError('Could not generate a unique code after multiple attempts. Try again.');
}

export async function syncHistoricalReferralCodesForUser(
  userUid: string,
  oldCode: string,
  newCode: string
): Promise<number> {
  if (!isValidShortReferralCode(newCode)) {
    throw new ReferralAppError('Target referral code must be a valid short code.');
  }

  const referralsQuery = query(
    collection(db, 'referrals'),
    where('referrerId', '==', userUid)
  );
  const snapshot = await getDocs(referralsQuery);

  let updatedCount = 0;
  let batch = writeBatch(db);
  let opsInBatch = 0;

  for (const refDoc of snapshot.docs) {
    const data = refDoc.data() as ReferralRecord;
    if (data.referralCode !== newCode) {
      batch.update(refDoc.ref, {
        referralCode: newCode,
        migratedFromCode: data.referralCode || oldCode,
      });

      const viewRef = doc(db, 'referralViews', userUid, 'items', refDoc.id);
      const viewSnap = await getDoc(viewRef);
      if (viewSnap.exists()) {
        batch.update(viewRef, {
          referralCode: newCode,
        });
        opsInBatch += 1;
      }

      opsInBatch += 1;
      updatedCount += 1;

      if (opsInBatch >= 400) {
        await batch.commit();
        batch = writeBatch(db);
        opsInBatch = 0;
      }
    }
  }

  if (opsInBatch > 0) {
    await batch.commit();
  }

  return updatedCount;
}

// =============================================================================
// Real-time Firestore Subscriptions
// =============================================================================

export function subscribeToUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as UserProfile);
    },
    (err) => onError(err)
  );
}

export function subscribeToUserReferralViews(
  uid: string,
  onData: (items: ReferralViewItem[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'referralViews', uid, 'items'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ReferralViewItem[] = snap.docs.map((d) => ({
        ...(d.data() as ReferralViewItem),
        id: d.id,
      }));
      onData(items);
    },
    (err) => onError(err)
  );
}

export function subscribeToAllReferrals(
  onData: (records: ReferralRecord[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'referrals'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const records: ReferralRecord[] = snap.docs.map((d) => ({
        ...(d.data() as ReferralRecord),
        id: d.id,
      }));
      onData(records);
    },
    (err) => onError(err)
  );
}

export function subscribeToAllUsers(
  onData: (users: UserProfile[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'users'));
  return onSnapshot(
    q,
    (snap) => {
      const users: UserProfile[] = snap.docs.map((d) => ({
        ...(d.data() as UserProfile),
        uid: d.id,
      }));
      onData(users);
    },
    (err) => onError(err)
  );
}

export function subscribeToRewardTransactions(
  onData: (txs: RewardTransaction[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'rewardTransactions'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const txs: RewardTransaction[] = snap.docs.map((d) => ({
        ...(d.data() as RewardTransaction),
        id: d.id,
      }));
      onData(txs);
    },
    (err) => onError(err)
  );
}

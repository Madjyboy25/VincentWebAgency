import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import type {
  CreateProjectInput,
  ManagedProjectStatus,
  ProjectAdminHistoryItem,
  ProjectDeliverable,
  ProjectHandoverGuide,
  ProjectMilestone,
  ProjectPublicEventType,
  ProjectPublicHistoryItem,
  ProjectRecord,
  ProjectRevisionRequest,
  ProjectUpdateItem,
  PublicProjectView,
  RevisionRequestStatus,
  SubmitRevisionRequestInput,
  UpdateProjectInput,
} from '../types/project';
import type { ReferralRecord } from '../types/referral';
import {
  computeMilestoneProgress,
  createDefaultMilestones,
  formatManagedProjectStatus,
  formatRevisionStatus,
  generateCandidateProjectTrackingId,
  isSafeAttachmentUrl,
  isSafeExternalHttpsUrl,
  isValidTrackingId,
  maskEmailEnd,
  normalizeTrackingId,
} from '../utils/projectUtils';
import { formatCurrency, ReferralAppError, roundCurrency } from '../utils/referralUtils';

const MAX_TRACKING_ID_ATTEMPTS = 15;

function validateProjectCoreFields(input: {
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  title: string;
  objective: string;
  agreedPrice: number;
  startDate: string;
}) {
  if (!input.clientName.trim()) {
    throw new ReferralAppError('Client / Business Owner Full Name is required.');
  }
  if (!input.clientEmail.trim() || !input.clientEmail.includes('@')) {
    throw new ReferralAppError('A valid client Email Address is required.');
  }
  if (!input.clientPhone.trim() || input.clientPhone.replace(/\D/g, '').length < 7) {
    throw new ReferralAppError('A valid client Phone Number is required.');
  }
  if (!input.title.trim()) {
    throw new ReferralAppError('Project Title is required.');
  }
  if (!input.objective.trim()) {
    throw new ReferralAppError('Project Objective is required.');
  }
  if (
    typeof input.agreedPrice !== 'number' ||
    !Number.isFinite(input.agreedPrice) ||
    input.agreedPrice <= 0 ||
    input.agreedPrice > 1_000_000
  ) {
    throw new ReferralAppError('Agreed Project Price must be a positive USD amount.');
  }
  if (!input.startDate.trim()) {
    throw new ReferralAppError('Project Start Date is required.');
  }
}

export async function fetchReferralsByReferrer(referrerId: string): Promise<ReferralRecord[]> {
  if (!referrerId) return [];
  const q = query(collection(db, 'referrals'), where('referrerId', '==', referrerId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    ...(d.data() as ReferralRecord),
    id: d.id,
  }));
}

export async function createProject(
  adminUid: string,
  adminEmail: string,
  input: CreateProjectInput
): Promise<{ projectDocId: string; trackingId: string }> {
  validateProjectCoreFields(input);

  const businessName = (input.businessName || '').trim().slice(0, 140);
  const clientName = input.clientName.trim().slice(0, 120);
  const clientEmail = input.clientEmail.trim().toLowerCase().slice(0, 160);
  const clientPhone = input.clientPhone.trim().slice(0, 40);
  const title = input.title.trim().slice(0, 140);
  const objective = input.objective.trim().slice(0, 4000);
  const agreedPrice = roundCurrency(input.agreedPrice);
  const startDate = input.startDate.trim().slice(0, 20);
  const expectedDeliveryDate = (input.expectedDeliveryDate || '').trim().slice(0, 20);
  const status: ManagedProjectStatus = input.status || 'pending';
  const referralCode = (input.referralCode || '').trim().slice(0, 64);
  const referralId = (input.referralId || '').trim().slice(0, 120);
  const referrerId = (input.referrerId || '').trim().slice(0, 120);
  const referrerName = (input.referrerName || '').trim().slice(0, 120);
  const privateAdminNotes = (input.privateAdminNotes || '').trim().slice(0, 5000);

  const milestones = createDefaultMilestones();
  if (status === 'completed') {
    const nowIso = new Date().toISOString();
    for (const m of milestones) {
      m.status = 'completed';
      m.updatedAt = nowIso;
    }
  } else if (status === 'in_progress') {
    milestones[0].status = 'completed';
    milestones[0].updatedAt = new Date().toISOString();
    milestones[1].status = 'in_progress';
    milestones[1].updatedAt = new Date().toISOString();
  }

  const overallProgress = status === 'completed' ? 100 : computeMilestoneProgress(milestones);
  const projectRef = doc(collection(db, 'projects'));

  for (let attempt = 0; attempt < MAX_TRACKING_ID_ATTEMPTS; attempt++) {
    const trackingId = generateCandidateProjectTrackingId();
    const publicRef = doc(db, 'publicProjects', trackingId);

    try {
      await runTransaction(db, async (tx) => {
        const existingPublic = await tx.get(publicRef);
        if (existingPublic.exists()) {
          throw new Error('TRACKING_ID_COLLISION');
        }

        // Optional referral sync read (must happen before writes in transaction)
        let linkedReferralSnap = null;
        let linkedReferralViewSnap = null;
        let linkedReferralRef = null;
        let linkedReferralViewRef = null;

        if (status === 'completed' && referralId) {
          linkedReferralRef = doc(db, 'referrals', referralId);
          linkedReferralSnap = await tx.get(linkedReferralRef);
          if (linkedReferralSnap.exists()) {
            const refData = linkedReferralSnap.data() as ReferralRecord;
            if (refData.status === 'pending' && refData.projectStatus !== 'completed') {
              linkedReferralViewRef = doc(db, 'referralViews', refData.referrerId, 'items', referralId);
              linkedReferralViewSnap = await tx.get(linkedReferralViewRef);
            }
          }
        }

        const completedTimestamp = status === 'completed' ? serverTimestamp() : null;

        // 1. Admin-only private master project record
        tx.set(projectRef, {
          trackingId,
          businessName,
          clientName,
          clientEmail,
          clientPhone,
          title,
          category: input.category,
          objective,
          agreedPrice,
          startDate,
          expectedDeliveryDate,
          status,
          overallProgress,
          milestones,
          deliverables: [],
          archived: false,
          referralCode,
          referralId,
          referrerId,
          referrerName,
          privateAdminNotes,
          createdAt: serverTimestamp(),
          createdBy: adminUid,
          updatedAt: serverTimestamp(),
          updatedBy: adminUid,
          completedAt: completedTimestamp,
        });

        // 2. Client-safe public projection (strictly excludes email, phone, private notes, referral info, internal doc ID)
        tx.set(publicRef, {
          trackingId,
          title,
          businessName,
          category: input.category,
          objective,
          agreedPrice,
          status,
          overallProgress,
          startDate,
          expectedDeliveryDate,
          milestones,
          deliverables: [],
          archived: false,
          maskedEmailHint: maskEmailEnd(clientEmail),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          completedAt: completedTimestamp,
        });

        // 3. Initial client-visible history event(s)
        const createdHistRef = doc(collection(db, 'publicProjects', trackingId, 'history'));
        tx.set(createdHistRef, {
          eventType: 'Project Created' as ProjectPublicEventType,
          summary: `Project "${title}" was created by Vincent Web Agency.`,
          createdAt: serverTimestamp(),
        });

        if (status === 'in_progress') {
          const startedHistRef = doc(collection(db, 'publicProjects', trackingId, 'history'));
          tx.set(startedHistRef, {
            eventType: 'Project Started' as ProjectPublicEventType,
            summary: 'Project work has officially started.',
            createdAt: serverTimestamp(),
          });
        } else if (status === 'completed') {
          const completedHistRef = doc(collection(db, 'publicProjects', trackingId, 'history'));
          tx.set(completedHistRef, {
            eventType: 'Project Completed' as ProjectPublicEventType,
            summary: 'Project has been marked as completed.',
            createdAt: serverTimestamp(),
          });
        }

        // 4. Internal admin audit log
        const adminHistRef = doc(collection(db, 'projects', projectRef.id, 'adminHistory'));
        tx.set(adminHistRef, {
          action: 'Project Created',
          previousValue: '—',
          newValue: `${title} (${trackingId}) · ${formatCurrency(agreedPrice)} · ${formatManagedProjectStatus(status)}`,
          adminUid,
          adminEmail,
          createdAt: serverTimestamp(),
        });

        // 5. Sync referral projectStatus if created directly as Completed (never approves commission!)
        if (
          linkedReferralRef &&
          linkedReferralSnap &&
          linkedReferralSnap.exists() &&
          linkedReferralViewRef
        ) {
          tx.update(linkedReferralRef, {
            projectStatus: 'completed',
            completedAt: serverTimestamp(),
          });
          if (linkedReferralViewSnap && linkedReferralViewSnap.exists()) {
            tx.update(linkedReferralViewRef, {
              projectStatus: 'completed',
              completedAt: serverTimestamp(),
            });
          }
        }
      });

      return { projectDocId: projectRef.id, trackingId };
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'TRACKING_ID_COLLISION') {
        continue;
      }
      throw err;
    }
  }

  throw new ReferralAppError(
    'Could not generate a unique Project ID right now. Please try again.'
  );
}

export async function updateProjectDetails(
  adminUid: string,
  adminEmail: string,
  projectDocId: string,
  input: UpdateProjectInput
): Promise<{ syncedReferralCompleted: boolean }> {
  validateProjectCoreFields(input);

  const businessName = (input.businessName || '').trim().slice(0, 140);
  const clientName = input.clientName.trim().slice(0, 120);
  const clientEmail = input.clientEmail.trim().toLowerCase().slice(0, 160);
  const clientPhone = input.clientPhone.trim().slice(0, 40);
  const title = input.title.trim().slice(0, 140);
  const objective = input.objective.trim().slice(0, 4000);
  const agreedPrice = roundCurrency(input.agreedPrice);
  const startDate = input.startDate.trim().slice(0, 20);
  const expectedDeliveryDate = (input.expectedDeliveryDate || '').trim().slice(0, 20);
  const nextStatus = input.status;
  const referralCode = (input.referralCode || '').trim().slice(0, 64);
  const referralId = (input.referralId || '').trim().slice(0, 120);
  const referrerId = (input.referrerId || '').trim().slice(0, 120);
  const referrerName = (input.referrerName || '').trim().slice(0, 120);

  const projectRef = doc(db, 'projects', projectDocId);
  let syncedReferralCompleted = false;

  await runTransaction(db, async (tx) => {
    const projectSnap = await tx.get(projectRef);
    if (!projectSnap.exists()) {
      throw new ReferralAppError('Project record not found.');
    }
    const existing = projectSnap.data() as ProjectRecord;
    const publicRef = doc(db, 'publicProjects', existing.trackingId);

    // Optional referral completion sync (reads MUST happen before writes)
    let linkedReferralRef = null;
    let linkedReferralViewRef = null;
    let shouldSyncReferral = false;
    let linkedReferralViewExists = false;

    const effectiveReferralId = referralId || existing.referralId;
    if (nextStatus === 'completed' && effectiveReferralId) {
      linkedReferralRef = doc(db, 'referrals', effectiveReferralId);
      const linkedReferralSnap = await tx.get(linkedReferralRef);
      if (linkedReferralSnap.exists()) {
        const refData = linkedReferralSnap.data() as ReferralRecord;
        if (refData.status === 'pending' && refData.projectStatus !== 'completed') {
          shouldSyncReferral = true;
          linkedReferralViewRef = doc(
            db,
            'referralViews',
            refData.referrerId,
            'items',
            effectiveReferralId
          );
          const viewSnap = await tx.get(linkedReferralViewRef);
          linkedReferralViewExists = viewSnap.exists();
        }
      }
    }

    const nextCompletedAt =
      nextStatus === 'completed'
        ? existing.completedAt || serverTimestamp()
        : existing.status === 'completed'
          ? null
          : existing.completedAt ?? null;

    const nextProgress = nextStatus === 'completed' ? 100 : existing.overallProgress;

    tx.update(projectRef, {
      businessName,
      clientName,
      clientEmail,
      clientPhone,
      title,
      category: input.category,
      objective,
      agreedPrice,
      startDate,
      expectedDeliveryDate,
      status: nextStatus,
      overallProgress: nextProgress,
      referralCode,
      referralId,
      referrerId,
      referrerName,
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
      completedAt: nextCompletedAt,
    });

    tx.update(publicRef, {
      title,
      businessName,
      category: input.category,
      objective,
      agreedPrice,
      status: nextStatus,
      overallProgress: nextProgress,
      startDate,
      expectedDeliveryDate,
      maskedEmailHint: maskEmailEnd(clientEmail),
      updatedAt: serverTimestamp(),
      completedAt: nextCompletedAt,
    });

    // Build granular internal audit entries
    const changes: Array<{ action: string; prev: string; next: string }> = [];
    if (existing.status !== nextStatus) {
      changes.push({
        action: 'Project Status Updated',
        prev: formatManagedProjectStatus(existing.status),
        next: formatManagedProjectStatus(nextStatus),
      });
    }
    if (existing.agreedPrice !== agreedPrice) {
      changes.push({
        action: 'Project Price Updated',
        prev: formatCurrency(existing.agreedPrice),
        next: formatCurrency(agreedPrice),
      });
    }
    if (existing.title !== title) {
      changes.push({ action: 'Project Title Updated', prev: existing.title, next: title });
    }
    if (existing.expectedDeliveryDate !== expectedDeliveryDate) {
      changes.push({
        action: 'Expected Delivery Date Updated',
        prev: existing.expectedDeliveryDate || 'Not set',
        next: expectedDeliveryDate || 'Not set',
      });
    }
    if (
      existing.objective !== objective ||
      existing.category !== input.category ||
      existing.startDate !== startDate ||
      existing.clientName !== clientName ||
      existing.businessName !== businessName ||
      existing.clientEmail !== clientEmail ||
      existing.clientPhone !== clientPhone ||
      existing.referralId !== referralId
    ) {
      changes.push({
        action: 'Project & Client Information Updated',
        prev: `${existing.clientName} (${existing.category})`,
        next: `${clientName} (${input.category})`,
      });
    }

    for (const c of changes) {
      const adminHistRef = doc(collection(db, 'projects', projectDocId, 'adminHistory'));
      tx.set(adminHistRef, {
        action: c.action,
        previousValue: c.prev,
        newValue: c.next,
        adminUid,
        adminEmail,
        createdAt: serverTimestamp(),
      });
    }

    // Client-visible public timeline events (strictly no private fields)
    if (existing.status !== nextStatus && nextStatus === 'in_progress') {
      const hRef = doc(collection(db, 'publicProjects', existing.trackingId, 'history'));
      tx.set(hRef, {
        eventType: 'Project Started' as ProjectPublicEventType,
        summary: 'Project status moved to In Progress.',
        createdAt: serverTimestamp(),
      });
    } else if (existing.status !== nextStatus && nextStatus === 'completed') {
      const hRef = doc(collection(db, 'publicProjects', existing.trackingId, 'history'));
      tx.set(hRef, {
        eventType: 'Project Completed' as ProjectPublicEventType,
        summary: 'Your website project has been completed by Vincent Web Agency.',
        createdAt: serverTimestamp(),
      });
    } else if (
      existing.status !== nextStatus ||
      existing.title !== title ||
      existing.objective !== objective ||
      existing.agreedPrice !== agreedPrice ||
      existing.expectedDeliveryDate !== expectedDeliveryDate ||
      existing.category !== input.category
    ) {
      const hRef = doc(collection(db, 'publicProjects', existing.trackingId, 'history'));
      tx.set(hRef, {
        eventType: 'Project Details Updated' as ProjectPublicEventType,
        summary:
          existing.status !== nextStatus
            ? `Project details updated (Status: ${formatManagedProjectStatus(nextStatus)}).`
            : 'Project details were updated by Vincent Web Agency.',
        createdAt: serverTimestamp(),
      });
    }

    // Referral completion sync (NEVER approves commission automatically!)
    if (shouldSyncReferral && linkedReferralRef && linkedReferralViewRef) {
      tx.update(linkedReferralRef, {
        projectStatus: 'completed',
        completedAt: serverTimestamp(),
      });
      if (linkedReferralViewExists) {
        tx.update(linkedReferralViewRef, {
          projectStatus: 'completed',
          completedAt: serverTimestamp(),
        });
      }
      const syncAuditRef = doc(collection(db, 'projects', projectDocId, 'adminHistory'));
      tx.set(syncAuditRef, {
        action: 'Linked Referral Marked Project Completed',
        previousValue: 'In Progress / Not Started',
        newValue: `Referral ${effectiveReferralId} projectStatus = completed (Commission remains Pending manual approval)`,
        adminUid,
        adminEmail,
        createdAt: serverTimestamp(),
      });
      syncedReferralCompleted = true;
    }
  });

  return { syncedReferralCompleted };
}

export async function updateProjectMilestones(
  adminUid: string,
  adminEmail: string,
  projectDocId: string,
  milestones: ProjectMilestone[],
  manualProgress?: number
): Promise<{ autoCompleted: boolean; syncedReferralCompleted: boolean }> {
  const projectRef = doc(db, 'projects', projectDocId);
  let autoCompleted = false;
  let syncedReferralCompleted = false;

  await runTransaction(db, async (tx) => {
    const projectSnap = await tx.get(projectRef);
    if (!projectSnap.exists()) {
      throw new ReferralAppError('Project record not found.');
    }
    const existing = projectSnap.data() as ProjectRecord;
    const publicRef = doc(db, 'publicProjects', existing.trackingId);

    const prevMap = new Map((existing.milestones || []).map((m) => [m.id, m]));
    const nowIso = new Date().toISOString();
    const newlyCompletedTitles: string[] = [];

    const normalizedMilestones: ProjectMilestone[] = milestones.map((m, index) => {
      const prev = prevMap.get(m.id);
      const changed = !prev || prev.status !== m.status;
      if (m.status === 'completed' && prev?.status !== 'completed') {
        newlyCompletedTitles.push(m.title);
      }
      return {
        id: m.id,
        order: index + 1,
        title: m.title,
        status: m.status,
        updatedAt: changed ? nowIso : prev?.updatedAt ?? null,
      };
    });

    const progressValue =
      typeof manualProgress === 'number' && Number.isFinite(manualProgress)
        ? Math.max(0, Math.min(100, Math.round(manualProgress)))
        : computeMilestoneProgress(normalizedMilestones);

    const allMilestonesCompleted =
      normalizedMilestones.length > 0 &&
      normalizedMilestones.every((m) => m.status === 'completed');

    const shouldAutoComplete =
      allMilestonesCompleted &&
      progressValue === 100 &&
      existing.status !== 'completed' &&
      existing.status !== 'cancelled';

    // Optional referral completion sync when auto-completing (reads MUST happen before writes)
    let linkedReferralRef = null;
    let linkedReferralViewRef = null;
    let shouldSyncReferral = false;
    let linkedReferralViewExists = false;

    if (shouldAutoComplete && existing.referralId) {
      linkedReferralRef = doc(db, 'referrals', existing.referralId);
      const linkedReferralSnap = await tx.get(linkedReferralRef);
      if (linkedReferralSnap.exists()) {
        const refData = linkedReferralSnap.data() as ReferralRecord;
        if (refData.status === 'pending' && refData.projectStatus !== 'completed') {
          shouldSyncReferral = true;
          linkedReferralViewRef = doc(
            db,
            'referralViews',
            refData.referrerId,
            'items',
            existing.referralId
          );
          const viewSnap = await tx.get(linkedReferralViewRef);
          linkedReferralViewExists = viewSnap.exists();
        }
      }
    }

    const projectUpdates: Record<string, unknown> = {
      milestones: normalizedMilestones,
      overallProgress: progressValue,
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    };

    const publicUpdates: Record<string, unknown> = {
      milestones: normalizedMilestones,
      overallProgress: progressValue,
      updatedAt: serverTimestamp(),
    };

    if (shouldAutoComplete) {
      const completedAtVal = existing.completedAt || serverTimestamp();
      projectUpdates.status = 'completed';
      projectUpdates.completedAt = completedAtVal;
      publicUpdates.status = 'completed';
      publicUpdates.completedAt = completedAtVal;
      autoCompleted = true;
    }

    tx.update(projectRef, projectUpdates);
    tx.update(publicRef, publicUpdates);

    for (const completedTitle of newlyCompletedTitles) {
      const pubHistRef = doc(collection(db, 'publicProjects', existing.trackingId, 'history'));
      tx.set(pubHistRef, {
        eventType: 'Milestone Completed' as ProjectPublicEventType,
        summary: `Milestone completed: ${completedTitle}.`,
        createdAt: serverTimestamp(),
      });
    }

    if (shouldAutoComplete) {
      const completedPubHistRef = doc(
        collection(db, 'publicProjects', existing.trackingId, 'history')
      );
      tx.set(completedPubHistRef, {
        eventType: 'Project Completed' as ProjectPublicEventType,
        summary: 'All milestones reached 100%. Your website project is now completed.',
        createdAt: serverTimestamp(),
      });

      const statusAdminHistRef = doc(collection(db, 'projects', projectDocId, 'adminHistory'));
      tx.set(statusAdminHistRef, {
        action: 'Project Auto-Completed (All Milestones 100%)',
        previousValue: formatManagedProjectStatus(existing.status),
        newValue: 'Completed',
        adminUid,
        adminEmail,
        createdAt: serverTimestamp(),
      });
    }

    const adminHistRef = doc(collection(db, 'projects', projectDocId, 'adminHistory'));
    tx.set(adminHistRef, {
      action: 'Milestones & Progress Updated',
      previousValue: `${existing.overallProgress}%`,
      newValue:
        newlyCompletedTitles.length > 0
          ? `${progressValue}% (Completed: ${newlyCompletedTitles.join(', ')})`
          : `${progressValue}%`,
      adminUid,
      adminEmail,
      createdAt: serverTimestamp(),
    });

    if (shouldSyncReferral && linkedReferralRef && linkedReferralViewRef) {
      tx.update(linkedReferralRef, {
        projectStatus: 'completed',
        completedAt: serverTimestamp(),
      });
      if (linkedReferralViewExists) {
        tx.update(linkedReferralViewRef, {
          projectStatus: 'completed',
          completedAt: serverTimestamp(),
        });
      }
      const syncAuditRef = doc(collection(db, 'projects', projectDocId, 'adminHistory'));
      tx.set(syncAuditRef, {
        action: 'Linked Referral Marked Project Completed',
        previousValue: 'In Progress / Not Started',
        newValue: `Referral ${existing.referralId} projectStatus = completed (Commission remains Pending manual approval)`,
        adminUid,
        adminEmail,
        createdAt: serverTimestamp(),
      });
      syncedReferralCompleted = true;
    }
  });

  return { autoCompleted, syncedReferralCompleted };
}

export async function updatePrivateAdminNotes(
  adminUid: string,
  adminEmail: string,
  projectDocId: string,
  notes: string
): Promise<void> {
  const cleanedNotes = notes.trim().slice(0, 5000);
  const projectRef = doc(db, 'projects', projectDocId);

  await runTransaction(db, async (tx) => {
    const projectSnap = await tx.get(projectRef);
    if (!projectSnap.exists()) {
      throw new ReferralAppError('Project record not found.');
    }
    const existing = projectSnap.data() as ProjectRecord;

    // Strictly updates admin-only `projects/{docId}` — NEVER touches `publicProjects`
    tx.update(projectRef, {
      privateAdminNotes: cleanedNotes,
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });

    const adminHistRef = doc(collection(db, 'projects', projectDocId, 'adminHistory'));
    tx.set(adminHistRef, {
      action: 'Private Admin Notes Updated',
      previousValue: existing.privateAdminNotes ? 'Previous internal notes' : 'Empty',
      newValue: cleanedNotes ? 'Updated internal notes (Admin-only)' : 'Cleared',
      adminUid,
      adminEmail,
      createdAt: serverTimestamp(),
    });
  });
}

const MAX_HANDOVER_PDF_BYTES = 3.5 * 1024 * 1024; // 3.5 MB
const PDF_BASE64_CHUNK_SIZE = 500_000; // <= 600KB Firestore rule limit per chunk

function readFileAsBase64Pdf(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      if (!base64 || !base64.startsWith('JVBERi0')) {
        reject(new ReferralAppError('The selected file is not a valid PDF document.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new ReferralAppError('Could not read the selected PDF file.'));
    reader.readAsDataURL(file);
  });
}

function sanitizePdfFileName(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/[^a-zA-Z0-9._ -]/g, '_')
    .replace(/\s+/g, ' ')
    .slice(0, 120);
  if (!cleaned) return 'Website-Handover-Guide.pdf';
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned}.pdf`;
}

export async function uploadProjectHandoverGuidePdf(
  adminUid: string,
  adminEmail: string,
  projectDocId: string,
  file: File
): Promise<{ trackingId: string; fileName: string; isFirstPublish: boolean }> {
  const isPdfMime = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdfMime) {
    throw new ReferralAppError('Please upload a PDF file (.pdf).');
  }
  if (file.size <= 0) {
    throw new ReferralAppError('The selected PDF file is empty.');
  }
  if (file.size > MAX_HANDOVER_PDF_BYTES) {
    throw new ReferralAppError(
      'PDF file is too large. Please upload a PDF up to 3.5 MB (tip: export from Google Docs as Standard PDF).'
    );
  }

  const base64Pdf = await readFileAsBase64Pdf(file);
  const chunks: string[] = [];
  for (let i = 0; i < base64Pdf.length; i += PDF_BASE64_CHUNK_SIZE) {
    chunks.push(base64Pdf.slice(i, i + PDF_BASE64_CHUNK_SIZE));
  }
  if (chunks.length === 0 || chunks.length >= 12) {
    throw new ReferralAppError('PDF file exceeds maximum chunk storage limit. Please use a smaller PDF.');
  }

  const fileName = sanitizePdfFileName(file.name);
  const projectRef = doc(db, 'projects', projectDocId);
  const projectSnap = await getDoc(projectRef);
  if (!projectSnap.exists()) {
    throw new ReferralAppError('Project record not found.');
  }
  const existing = projectSnap.data() as ProjectRecord;
  const trackingId = existing.trackingId;
  const isFirstPublish = !existing.handoverGuide?.fileName;
  const previousChunkCount = existing.handoverGuide?.chunkCount || 0;

  // Write PDF chunks into publicProjects/{trackingId}/handoverGuideChunks
  const chunksCol = collection(db, 'publicProjects', trackingId, 'handoverGuideChunks');
  const chunkBatch = writeBatch(db);
  chunks.forEach((data, index) => {
    chunkBatch.set(doc(chunksCol, String(index)), {
      index,
      data,
    });
  });
  await chunkBatch.commit();

  // Clean up any leftover chunks if the previous PDF had more chunks
  if (previousChunkCount > chunks.length) {
    for (let i = chunks.length; i < previousChunkCount; i++) {
      await deleteDoc(doc(chunksCol, String(i))).catch(() => {});
    }
  }

  // Atomically update metadata on projects + publicProjects + timelines
  const publicRef = doc(db, 'publicProjects', trackingId);
  const guidePayload: ProjectHandoverGuide = {
    fileName,
    fileSizeBytes: file.size,
    mimeType: 'application/pdf',
    chunkCount: chunks.length,
    updatedAt: new Date().toISOString(),
  };

  await runTransaction(db, async (tx) => {
    tx.update(projectRef, {
      handoverGuide: guidePayload,
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });

    tx.update(publicRef, {
      handoverGuide: guidePayload,
      updatedAt: serverTimestamp(),
    });

    const pubHistRef = doc(collection(db, 'publicProjects', trackingId, 'history'));
    tx.set(pubHistRef, {
      eventType: 'Handover Guide Published' as ProjectPublicEventType,
      summary: isFirstPublish
        ? `Your Website Handover Guide PDF (${fileName}) is now available to download.`
        : `Your Website Handover Guide PDF (${fileName}) was updated by Vincent Web Agency.`,
      createdAt: serverTimestamp(),
    });

    const adminHistRef = doc(collection(db, 'projects', projectDocId, 'adminHistory'));
    tx.set(adminHistRef, {
      action: isFirstPublish
        ? 'Website Handover Guide PDF Uploaded'
        : 'Website Handover Guide PDF Replaced',
      previousValue: existing.handoverGuide?.fileName || 'Not uploaded',
      newValue: `${fileName} (${(file.size / 1024).toFixed(0)} KB)`,
      adminUid,
      adminEmail,
      createdAt: serverTimestamp(),
    });
  });

  return { trackingId, fileName, isFirstPublish };
}

export async function downloadProjectHandoverGuidePdf(
  rawTrackingId: string,
  fileName?: string
): Promise<void> {
  const trackingId = normalizeTrackingId(rawTrackingId);
  if (!isValidTrackingId(trackingId)) {
    throw new ReferralAppError('Invalid Project ID.');
  }

  const chunksSnap = await getDocs(
    query(
      collection(db, 'publicProjects', trackingId, 'handoverGuideChunks'),
      orderBy('index', 'asc')
    )
  );

  if (chunksSnap.empty) {
    throw new ReferralAppError('The Website Handover Guide PDF could not be found.');
  }

  const base64 = chunksSnap.docs.map((d) => String(d.data().data || '')).join('');
  if (!base64 || !base64.startsWith('JVBERi0')) {
    throw new ReferralAppError('The stored PDF file appears incomplete. Please contact support.');
  }

  const binaryStr = atob(base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }

  const blob = new Blob([bytes], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = sanitizePdfFileName(fileName || `Website-Handover-Guide-${trackingId}.pdf`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
}

export async function setProjectArchived(
  adminUid: string,
  adminEmail: string,
  projectDocId: string,
  archived: boolean
): Promise<void> {
  const projectRef = doc(db, 'projects', projectDocId);

  await runTransaction(db, async (tx) => {
    const projectSnap = await tx.get(projectRef);
    if (!projectSnap.exists()) {
      throw new ReferralAppError('Project record not found.');
    }
    const existing = projectSnap.data() as ProjectRecord;
    const publicRef = doc(db, 'publicProjects', existing.trackingId);

    tx.update(projectRef, {
      archived,
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });

    tx.update(publicRef, {
      archived,
      updatedAt: serverTimestamp(),
    });

    const adminHistRef = doc(collection(db, 'projects', projectDocId, 'adminHistory'));
    tx.set(adminHistRef, {
      action: archived ? 'Project Archived' : 'Project Restored',
      previousValue: existing.archived ? 'Archived' : 'Active',
      newValue: archived ? 'Archived' : 'Active',
      adminUid,
      adminEmail,
      createdAt: serverTimestamp(),
    });
  });
}

export async function publishProjectUpdate(
  adminUid: string,
  adminEmail: string,
  projectDocId: string,
  trackingId: string,
  payload: {
    title: string;
    description: string;
    attachmentUrl?: string;
    attachmentName?: string;
  }
): Promise<void> {
  const title = payload.title.trim().slice(0, 140);
  const description = payload.description.trim().slice(0, 3000);
  const attachmentUrl = (payload.attachmentUrl || '').trim();
  const attachmentName = (payload.attachmentName || '').trim().slice(0, 120);

  if (!title || !description) {
    throw new ReferralAppError('Update Title and Description are required.');
  }
  if (attachmentUrl && !isSafeAttachmentUrl(attachmentUrl)) {
    throw new ReferralAppError(
      'Attachment must be a valid https:// URL or an uploaded JPG/PNG/WebP screenshot.'
    );
  }

  const batch = writeBatch(db);
  const updateRef = doc(collection(db, 'publicProjects', trackingId, 'updates'));
  batch.set(updateRef, {
    title,
    description,
    attachmentUrl,
    attachmentName,
    createdAt: serverTimestamp(),
  });

  const pubHistRef = doc(collection(db, 'publicProjects', trackingId, 'history'));
  batch.set(pubHistRef, {
    eventType: 'Progress Update Posted' as ProjectPublicEventType,
    summary: `Progress update posted: ${title}`,
    createdAt: serverTimestamp(),
  });

  const adminHistRef = doc(collection(db, 'projects', projectDocId, 'adminHistory'));
  batch.set(adminHistRef, {
    action: 'Progress Update Published',
    previousValue: '—',
    newValue: title,
    adminUid,
    adminEmail,
    createdAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function addProjectDeliverable(
  adminUid: string,
  adminEmail: string,
  projectDocId: string,
  payload: {
    title: string;
    description?: string;
    url: string;
  }
): Promise<void> {
  const title = payload.title.trim().slice(0, 140);
  const description = (payload.description || '').trim().slice(0, 400);
  const url = payload.url.trim();

  if (!title) {
    throw new ReferralAppError('Deliverable title is required.');
  }
  if (!url || !isSafeAttachmentUrl(url)) {
    throw new ReferralAppError(
      'Deliverable must be a valid https:// link or an uploaded JPG/PNG/WebP image.'
    );
  }

  const projectRef = doc(db, 'projects', projectDocId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(projectRef);
    if (!snap.exists()) {
      throw new ReferralAppError('Project record not found.');
    }
    const existing = snap.data() as ProjectRecord;
    const publicRef = doc(db, 'publicProjects', existing.trackingId);

    const newItem: ProjectDeliverable = {
      id: `del_${Date.now()}`,
      title,
      description,
      url,
      uploadedAt: new Date().toISOString(),
    };
    const nextDeliverables = [newItem, ...(existing.deliverables || [])].slice(0, 25);

    tx.update(projectRef, {
      deliverables: nextDeliverables,
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });
    tx.update(publicRef, {
      deliverables: nextDeliverables,
      updatedAt: serverTimestamp(),
    });

    const pubHistRef = doc(collection(db, 'publicProjects', existing.trackingId, 'history'));
    tx.set(pubHistRef, {
      eventType: 'Deliverable Uploaded' as ProjectPublicEventType,
      summary: `Deliverable shared: ${title}`,
      createdAt: serverTimestamp(),
    });

    const adminHistRef = doc(collection(db, 'projects', projectDocId, 'adminHistory'));
    tx.set(adminHistRef, {
      action: 'Deliverable Uploaded',
      previousValue: `${(existing.deliverables || []).length} deliverables`,
      newValue: title,
      adminUid,
      adminEmail,
      createdAt: serverTimestamp(),
    });
  });
}

export async function removeProjectDeliverable(
  adminUid: string,
  adminEmail: string,
  projectDocId: string,
  deliverableId: string
): Promise<void> {
  const projectRef = doc(db, 'projects', projectDocId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(projectRef);
    if (!snap.exists()) {
      throw new ReferralAppError('Project record not found.');
    }
    const existing = snap.data() as ProjectRecord;
    const publicRef = doc(db, 'publicProjects', existing.trackingId);
    const removed = (existing.deliverables || []).find((d) => d.id === deliverableId);
    const nextDeliverables = (existing.deliverables || []).filter((d) => d.id !== deliverableId);

    tx.update(projectRef, {
      deliverables: nextDeliverables,
      updatedAt: serverTimestamp(),
      updatedBy: adminUid,
    });
    tx.update(publicRef, {
      deliverables: nextDeliverables,
      updatedAt: serverTimestamp(),
    });

    const adminHistRef = doc(collection(db, 'projects', projectDocId, 'adminHistory'));
    tx.set(adminHistRef, {
      action: 'Deliverable Removed',
      previousValue: removed?.title || deliverableId,
      newValue: 'Removed',
      adminUid,
      adminEmail,
      createdAt: serverTimestamp(),
    });
  });
}

export async function reviewRevisionRequest(
  adminUid: string,
  adminEmail: string,
  projectDocId: string,
  trackingId: string,
  requestId: string,
  payload: {
    status: RevisionRequestStatus;
    adminResponse: string;
    requestTitle: string;
    previousStatus: RevisionRequestStatus;
  }
): Promise<void> {
  const responseText = payload.adminResponse.trim().slice(0, 2000);
  const reqRef = doc(db, 'publicProjects', trackingId, 'revisionRequests', requestId);

  const batch = writeBatch(db);
  batch.update(reqRef, {
    status: payload.status,
    adminResponse: responseText,
    updatedAt: serverTimestamp(),
    completedAt: payload.status === 'completed' ? serverTimestamp() : null,
  });

  const pubHistRef = doc(collection(db, 'publicProjects', trackingId, 'history'));
  batch.set(pubHistRef, {
    eventType: 'Revision Request Reviewed' as ProjectPublicEventType,
    summary: `Edit request "${payload.requestTitle}" updated to ${formatRevisionStatus(payload.status)}.`,
    createdAt: serverTimestamp(),
  });

  const adminHistRef = doc(collection(db, 'projects', projectDocId, 'adminHistory'));
  batch.set(adminHistRef, {
    action: `Revision Request Updated (${payload.requestTitle})`,
    previousValue: formatRevisionStatus(payload.previousStatus),
    newValue: formatRevisionStatus(payload.status),
    adminUid,
    adminEmail,
    createdAt: serverTimestamp(),
  });

  await batch.commit();
}

// =============================================================================
// Public Unauthenticated Project Tracking & Revision Submission (Spark-Safe)
// =============================================================================

export async function lookupPublicProjectByTrackingId(
  rawTrackingId: string
): Promise<PublicProjectView | null> {
  const normalized = normalizeTrackingId(rawTrackingId);
  if (!isValidTrackingId(normalized)) {
    throw new ReferralAppError(
      'Invalid Project ID format. Please enter the ID provided by Vincent Web Agency (example: VWA-2026-A83F21).'
    );
  }

  const snap = await getDoc(doc(db, 'publicProjects', normalized));
  if (!snap.exists()) {
    return null;
  }

  return snap.data() as PublicProjectView;
}

export async function submitClientRevisionRequest(
  rawTrackingId: string,
  input: SubmitRevisionRequestInput
): Promise<string> {
  const trackingId = normalizeTrackingId(rawTrackingId);
  if (!isValidTrackingId(trackingId)) {
    throw new ReferralAppError('Invalid Project ID.');
  }

  const title = input.title.trim().slice(0, 140);
  const description = input.description.trim().slice(0, 3000);
  const affectedSection = input.affectedSection.trim().slice(0, 160);
  const attachmentUrl = (input.attachmentUrl || '').trim();
  const attachmentName = (input.attachmentName || '').trim().slice(0, 120);

  if (title.length < 3) {
    throw new ReferralAppError('Please enter a short Request Title (at least 3 characters).');
  }
  if (description.length < 5) {
    throw new ReferralAppError('Please describe the requested change (at least 5 characters).');
  }
  if (affectedSection.length < 1) {
    throw new ReferralAppError('Please specify the affected website page or section.');
  }
  if (attachmentUrl && !isSafeAttachmentUrl(attachmentUrl)) {
    throw new ReferralAppError(
      'Reference attachment must be an https:// link or an uploaded JPG/PNG/WebP screenshot.'
    );
  }

  const reqRef = doc(collection(db, 'publicProjects', trackingId, 'revisionRequests'));
  const histRef = doc(db, 'publicProjects', trackingId, 'history', `rev_${reqRef.id}`);

  const batch = writeBatch(db);
  batch.set(reqRef, {
    title,
    description,
    affectedSection,
    attachmentUrl,
    attachmentName,
    status: 'submitted',
    adminResponse: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    completedAt: null,
  });

  batch.set(histRef, {
    eventType: 'Revision Request Submitted' as ProjectPublicEventType,
    summary: `Edit request submitted: ${title}`.slice(0, 240),
    requestId: reqRef.id,
    createdAt: serverTimestamp(),
  });

  await batch.commit();
  return reqRef.id;
}

// =============================================================================
// Server-Verified Email Code Flow for Client Edit Requests & Request History
// =============================================================================

async function parseApiJson<T>(
  resp: Response,
  fallbackError = 'Unable to complete request. Please try again.'
): Promise<T> {
  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  if (!resp.ok) {
    if (data.error) {
      throw new ReferralAppError(data.error);
    }
    if (resp.status === 404) {
      throw new ReferralAppError(
        `${fallbackError} (Server route not found — please make sure the latest site update is deployed.)`
      );
    }
    if (resp.status >= 500) {
      throw new ReferralAppError(
        `${fallbackError} (Server error ${resp.status} — please check your server environment variables and deployment logs.)`
      );
    }
    throw new ReferralAppError(fallbackError);
  }
  return data;
}

export async function requestProjectVerificationCode(
  rawTrackingId: string
): Promise<{ maskedEmail: string; expiresInMinutes: number; message: string }> {
  const trackingId = normalizeTrackingId(rawTrackingId);
  if (!isValidTrackingId(trackingId)) {
    throw new ReferralAppError('Invalid Project ID.');
  }
  const resp = await fetch(`/api/projects/${encodeURIComponent(trackingId)}/send-code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  return parseApiJson<{ maskedEmail: string; expiresInMinutes: number; message: string }>(
    resp,
    'Unable to send verification code right now. Please try again.'
  );
}

export async function verifyProjectEmailCode(
  rawTrackingId: string,
  code: string
): Promise<{ token: string; expiresAt: number; maskedEmail: string }> {
  const trackingId = normalizeTrackingId(rawTrackingId);
  if (!isValidTrackingId(trackingId)) {
    throw new ReferralAppError('Invalid Project ID.');
  }
  const resp = await fetch(`/api/projects/${encodeURIComponent(trackingId)}/verify-code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: code.trim() }),
  });
  return parseApiJson<{ token: string; expiresAt: number; maskedEmail: string }>(
    resp,
    'Unable to verify your code right now. Please try again.'
  );
}

export async function fetchVerifiedRevisionRequests(
  rawTrackingId: string,
  token: string
): Promise<ProjectRevisionRequest[]> {
  const trackingId = normalizeTrackingId(rawTrackingId);
  const resp = await fetch(`/api/projects/${encodeURIComponent(trackingId)}/revision-requests`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await parseApiJson<{ requests: ProjectRevisionRequest[] }>(
    resp,
    'Unable to load edit requests right now. Please try again.'
  );
  return data.requests || [];
}

export async function submitVerifiedRevisionRequest(
  rawTrackingId: string,
  token: string,
  input: SubmitRevisionRequestInput
): Promise<ProjectRevisionRequest> {
  const trackingId = normalizeTrackingId(rawTrackingId);
  const resp = await fetch(`/api/projects/${encodeURIComponent(trackingId)}/revision-requests`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parseApiJson<{ request: ProjectRevisionRequest }>(
    resp,
    'Unable to submit your edit request right now. Please try again.'
  );
  return data.request;
}

export async function sendHandoverGuideAsAdmin(
  rawTrackingId: string,
  idToken: string
): Promise<{ ok: boolean; maskedEmail: string }> {
  const trackingId = normalizeTrackingId(rawTrackingId);
  if (!isValidTrackingId(trackingId)) {
    throw new ReferralAppError('Invalid Project ID.');
  }
  const resp = await fetch(
    `/api/projects/${encodeURIComponent(trackingId)}/handover-guide/send-admin`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({}),
    }
  );
  return parseApiJson<{ ok: boolean; maskedEmail: string }>(
    resp,
    'Unable to email the Website Handover Guide right now. Please try again.'
  );
}

export async function sendHandoverGuideToClientEmail(
  rawTrackingId: string
): Promise<{ ok: boolean; maskedEmail: string }> {
  const trackingId = normalizeTrackingId(rawTrackingId);
  if (!isValidTrackingId(trackingId)) {
    throw new ReferralAppError('Invalid Project ID.');
  }
  const resp = await fetch(`/api/projects/${encodeURIComponent(trackingId)}/handover-guide/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  return parseApiJson<{ ok: boolean; maskedEmail: string }>(
    resp,
    'Unable to send the Website Handover Guide to your email right now. Please try again.'
  );
}

// =============================================================================
// Real-time Subscriptions
// =============================================================================

export function subscribeToAllProjects(
  onData: (projects: ProjectRecord[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'projects'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          ...(d.data() as ProjectRecord),
          id: d.id,
        }))
      );
    },
    (err) => onError(err)
  );
}

export function subscribeToProjectAdminHistory(
  projectDocId: string,
  onData: (items: ProjectAdminHistoryItem[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'projects', projectDocId, 'adminHistory'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          ...(d.data() as ProjectAdminHistoryItem),
          id: d.id,
        }))
      );
    },
    (err) => onError(err)
  );
}

export function subscribeToPublicProject(
  trackingId: string,
  onData: (project: PublicProjectView | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'publicProjects', trackingId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as PublicProjectView) : null);
    },
    (err) => onError(err)
  );
}

export function subscribeToProjectUpdates(
  trackingId: string,
  onData: (items: ProjectUpdateItem[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'publicProjects', trackingId, 'updates'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          ...(d.data() as ProjectUpdateItem),
          id: d.id,
        }))
      );
    },
    (err) => onError(err)
  );
}

export function subscribeToProjectRevisionRequests(
  trackingId: string,
  onData: (items: ProjectRevisionRequest[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'publicProjects', trackingId, 'revisionRequests'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          ...(d.data() as ProjectRevisionRequest),
          id: d.id,
        }))
      );
    },
    (err) => onError(err)
  );
}

export function subscribeToProjectPublicHistory(
  trackingId: string,
  onData: (items: ProjectPublicHistoryItem[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'publicProjects', trackingId, 'history'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          ...(d.data() as ProjectPublicHistoryItem),
          id: d.id,
        }))
      );
    },
    (err) => onError(err)
  );
}

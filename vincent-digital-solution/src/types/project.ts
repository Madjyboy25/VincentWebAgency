import type { Timestamp } from 'firebase/firestore';

export type ManagedProjectStatus =
  | 'pending'
  | 'in_progress'
  | 'on_hold'
  | 'completed'
  | 'cancelled';

export type ProjectCategory =
  | 'Landing Page / Showcase Website'
  | 'Business Website'
  | 'E-commerce Website'
  | 'Web Application'
  | 'Website Redesign'
  | 'Custom Project';

export type MilestoneStatus = 'not_started' | 'in_progress' | 'completed' | 'on_hold';

export type RevisionRequestStatus =
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'in_progress'
  | 'completed'
  | 'declined';

export type ProjectPublicEventType =
  | 'Project Created'
  | 'Project Started'
  | 'Project Details Updated'
  | 'Milestone Completed'
  | 'Progress Update Posted'
  | 'Revision Request Submitted'
  | 'Revision Request Reviewed'
  | 'Deliverable Uploaded'
  | 'Handover Guide Published'
  | 'Project Completed';

export interface ProjectHandoverGuide {
  fileName: string;
  fileSizeBytes: number;
  mimeType: 'application/pdf';
  chunkCount: number;
  updatedAt?: string | null;
}

export interface ProjectMilestone {
  id: string;
  order: number;
  title: string;
  status: MilestoneStatus;
  updatedAt?: string | null;
}

export interface ProjectDeliverable {
  id: string;
  title: string;
  description: string;
  url: string;
  uploadedAt: string;
}

/**
 * Private admin-only master record stored in `projects/{projectDocId}`.
 * NEVER readable by unauthenticated users or regular referral members.
 */
export interface ProjectRecord {
  id: string; // Internal Firestore document ID
  trackingId: string; // Immutable public tracking ID (VWA-YYYY-XXXXXX)
  // Client Information (email & phone stay strictly private)
  businessName: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  // Project Details
  title: string;
  category: ProjectCategory;
  objective: string;
  agreedPrice: number;
  startDate: string; // YYYY-MM-DD
  expectedDeliveryDate: string; // YYYY-MM-DD or ''
  // Status & Progress
  status: ManagedProjectStatus;
  overallProgress: number; // 0..100
  milestones: ProjectMilestone[];
  deliverables: ProjectDeliverable[];
  handoverGuide?: ProjectHandoverGuide | null;
  archived: boolean;
  // Referral Association (private admin link; never exposed publicly)
  referralCode: string;
  referralId: string;
  referrerId: string;
  referrerName: string;
  // Strictly internal notes (never copied to publicProjects)
  privateAdminNotes: string;
  // Timestamps & Audit
  createdAt?: Timestamp | null;
  createdBy: string;
  updatedAt?: Timestamp | null;
  updatedBy: string;
  completedAt?: Timestamp | null;
}

/**
 * Client-visible projection stored in `publicProjects/{trackingId}`.
 * Strictly omits clientEmail, clientPhone, privateAdminNotes, referral info, and internal projectDocId.
 */
export interface PublicProjectView {
  trackingId: string;
  title: string;
  businessName: string;
  category: ProjectCategory;
  objective: string;
  agreedPrice: number;
  status: ManagedProjectStatus;
  overallProgress: number;
  startDate: string;
  expectedDeliveryDate: string;
  milestones: ProjectMilestone[];
  deliverables: ProjectDeliverable[];
  handoverGuide?: ProjectHandoverGuide | null;
  archived: boolean;
  maskedEmailHint?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  completedAt?: Timestamp | null;
}

/**
 * Client-visible update posted by administrator under `publicProjects/{trackingId}/updates/{id}`.
 */
export interface ProjectUpdateItem {
  id: string;
  title: string;
  description: string;
  attachmentUrl: string;
  attachmentName: string;
  createdAt?: Timestamp | null;
}

/**
 * Client-submitted revision request under `publicProjects/{trackingId}/revisionRequests/{id}`.
 */
export interface ProjectRevisionRequest {
  id: string;
  title: string;
  description: string;
  affectedSection: string;
  attachmentUrl: string;
  attachmentName: string;
  status: RevisionRequestStatus;
  adminResponse: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
  completedAt?: Timestamp | string | null;
}

/**
 * Client-visible chronological history event under `publicProjects/{trackingId}/history/{id}`.
 */
export interface ProjectPublicHistoryItem {
  id: string;
  eventType: ProjectPublicEventType;
  summary: string;
  createdAt?: Timestamp | null;
}

/**
 * Admin-only internal audit history under `projects/{projectDocId}/adminHistory/{id}`.
 */
export interface ProjectAdminHistoryItem {
  id: string;
  action: string;
  previousValue: string;
  newValue: string;
  adminUid: string;
  adminEmail: string;
  createdAt?: Timestamp | null;
}

export interface CreateProjectInput {
  businessName?: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  title: string;
  category: ProjectCategory;
  objective: string;
  agreedPrice: number;
  startDate: string;
  expectedDeliveryDate?: string;
  status: ManagedProjectStatus;
  referralCode?: string;
  referralId?: string;
  referrerId?: string;
  referrerName?: string;
  privateAdminNotes?: string;
}

export interface UpdateProjectInput {
  businessName?: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  title: string;
  category: ProjectCategory;
  objective: string;
  agreedPrice: number;
  startDate: string;
  expectedDeliveryDate?: string;
  status: ManagedProjectStatus;
  referralCode?: string;
  referralId?: string;
  referrerId?: string;
  referrerName?: string;
}

export interface SubmitRevisionRequestInput {
  title: string;
  description: string;
  affectedSection: string;
  attachmentUrl?: string;
  attachmentName?: string;
}

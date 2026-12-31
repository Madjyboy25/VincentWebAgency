import type { Timestamp } from 'firebase/firestore';

export type FormSubmissionStatus =
  | 'new'
  | 'reviewed'
  | 'contacted'
  | 'converted'
  | 'archived';

export type FormSubmissionType = 'contact' | 'intake';

export interface FormAnswerItem {
  label: string;
  value: string;
}

export interface FormSubmissionRecord {
  id: string;
  formType: FormSubmissionType;
  categorySlug: string;
  categoryName: string;
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  serviceArea: string;
  referralCode: string;
  answers: FormAnswerItem[];
  status: FormSubmissionStatus;
  adminNotes: string;
  emailNotified: boolean;
  sourcePath: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SubmitFormPayload {
  formType: FormSubmissionType;
  categorySlug: string;
  categoryName: string;
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  serviceArea?: string;
  referralCode?: string;
  sourcePath?: string;
  answers: FormAnswerItem[];
  /** Hidden anti-spam honeypot field — must stay empty for real visitors */
  website_hp?: string;
}

export interface SubmitFormResult {
  ok: boolean;
  id: string | null;
  savedToDashboard?: boolean;
  emailSent?: boolean;
}

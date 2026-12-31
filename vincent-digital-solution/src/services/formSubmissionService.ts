import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import type {
  FormAnswerItem,
  FormSubmissionRecord,
  FormSubmissionStatus,
  SubmitFormPayload,
  SubmitFormResult,
} from '../types/formSubmission';

export const FORM_SUBMISSION_STATUS_META: Record<
  FormSubmissionStatus,
  { label: string; badgeClass: string }
> = {
  new: {
    label: 'New',
    badgeClass: 'bg-orange-100 text-orange-800 border-orange-200',
  },
  reviewed: {
    label: 'Reviewed',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  contacted: {
    label: 'Contacted',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
  converted: {
    label: 'Converted',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  archived: {
    label: 'Archived',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export async function submitWebsiteForm(payload: SubmitFormPayload): Promise<SubmitFormResult> {
  const response = await fetch('/api/forms/submit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  let data: { ok?: boolean; id?: string | null; error?: string; savedToDashboard?: boolean; emailSent?: boolean } = {};
  try {
    data = (await response.json()) as typeof data;
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(
      data.error || 'We could not submit your form right now. Please try again or call 862-335-4700.'
    );
  }

  return {
    ok: true,
    id: data.id ?? null,
    savedToDashboard: Boolean(data.savedToDashboard),
    emailSent: Boolean(data.emailSent),
  };
}

export function subscribeToAllFormSubmissions(
  onData: (items: FormSubmissionRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'formSubmissions'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: FormSubmissionRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        const rawAnswers = Array.isArray(data.answers) ? data.answers : [];
        const answers: FormAnswerItem[] = rawAnswers
          .filter(
            (item: unknown): item is { label: string; value: string } =>
              Boolean(item && typeof item === 'object' && 'label' in item && 'value' in item)
          )
          .map((item) => ({
            label: String(item.label || ''),
            value: String(item.value || ''),
          }));

        return {
          id: d.id,
          formType: data.formType === 'contact' ? 'contact' : 'intake',
          categorySlug: String(data.categorySlug || 'other'),
          categoryName: String(data.categoryName || 'General Inquiry'),
          fullName: String(data.fullName || ''),
          businessName: String(data.businessName || ''),
          email: String(data.email || ''),
          phone: String(data.phone || ''),
          serviceArea: String(data.serviceArea || ''),
          referralCode: String(data.referralCode || ''),
          answers,
          status: (data.status as FormSubmissionStatus) || 'new',
          adminNotes: String(data.adminNotes || ''),
          emailNotified: Boolean(data.emailNotified),
          sourcePath: String(data.sourcePath || '/'),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      onData(list);
    },
    (err) => onError(err)
  );
}

export async function updateFormSubmissionStatusAndNotes(
  submissionId: string,
  updates: { status: FormSubmissionStatus; adminNotes: string }
): Promise<void> {
  const docRef = doc(db, 'formSubmissions', submissionId);
  await updateDoc(docRef, {
    status: updates.status,
    adminNotes: updates.adminNotes.trim().slice(0, 4000),
    updatedAt: serverTimestamp(),
  });
}

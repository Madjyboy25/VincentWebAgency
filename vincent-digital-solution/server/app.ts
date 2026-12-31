import express, { type Express } from 'express';
import { createFormsRouter } from './formsApi.ts';
import { createProjectVerificationRouter } from './projectVerificationApi.ts';
import { createReferralsRouter } from './referralsApi.ts';

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  // 1MB JSON limit safely allows compressed JPEG screenshot attachments (<= 280KB) while preventing abuse
  app.use(express.json({ limit: '1mb' }));

  // Mount Project Email Verification & Edit Requests API
  app.use('/api/projects', createProjectVerificationRouter());

  // Mount Website Forms API (Contact + all 11 Industry Intake Forms -> Firestore + Resend)
  app.use('/api/forms', createFormsRouter());

  // Mount Referral Email Notifications API (Verified Admin Only)
  app.use('/api/referrals', createReferralsRouter());

  return app;
}

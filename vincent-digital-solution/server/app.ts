import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { createFormsRouter } from './formsApi.ts';
import { createProjectVerificationRouter } from './projectVerificationApi.ts';
import { createReferralsRouter } from './referralsApi.ts';

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  // 1MB JSON limit safely allows compressed JPEG screenshot attachments (<= 280KB) while preventing abuse
  app.use(express.json({ limit: '1mb' }));

  // Mount Project Email Verification, Edit Requests & Handover Guide API
  app.use('/api/projects', createProjectVerificationRouter());

  // Mount Website Forms API (Contact + all 11 Industry Intake Forms -> Firestore + Resend)
  app.use('/api/forms', createFormsRouter());

  // Mount Referral Email Notifications API (Verified Admin Only)
  app.use('/api/referrals', createReferralsRouter());

  // Ensure unmatched /api/* requests always return JSON (never SPA HTML)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'API route not found. Please make sure the latest backend changes are deployed.',
    });
  });

  // Ensure Express JSON parse errors or unexpected API errors always return JSON
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api')) {
      next(err);
      return;
    }
    const status =
      typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    console.error('Unhandled API error:', err);
    res.status(status >= 400 && status < 600 ? status : 500).json({
      error:
        status === 400
          ? 'Invalid request payload. Please try again.'
          : 'Unexpected server error while processing your request. Please try again.',
    });
  });

  return app;
}

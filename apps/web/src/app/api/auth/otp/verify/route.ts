import { z } from 'zod';
import { badRequest, readBody, route } from '@/server/api';
import { rateLimit } from '@/server/rateLimit';
import { verifyOtp } from '@/server/otp';

const Body = z.object({
  email: z.string().trim().toLowerCase().email('Add a valid email.'),
  code: z.string().regex(/^\d{4}$/, 'Enter the 4-digit code.'),
});

/** Confirms an account with the 4-digit code. The session is created only afterwards, on sign-in. */
export const POST = route(
  async ({ req }) => {
    const { email, code } = await readBody(req, Body);
    // IP (from the route wrapper) and mailbox both have a short attempt budget.
    if (!rateLimit(`otp-try:${email}`, 10, 15 * 60_000)) throw badRequest('Too many wrong codes. Ask for a new one and try again.');
    const result = await verifyOtp(email, code);
    switch (result) {
      case 'ok':
      case 'already_verified':
        return { ok: true, verified: true };
      case 'too_many':
        throw badRequest('Too many wrong codes. Ask for a new one and try again.', { code: 'Ask for a new code.' });
      case 'expired':
        throw badRequest('That code has expired. Ask for a new one.', { code: 'Ask for a new code.' });
      case 'invalid':
        throw badRequest('That code isn’t right. Check your email and try again.', { code: 'Check the 4 digits.' });
      default:
        // Don't reveal whether an address has an account.
        throw badRequest('We couldn’t verify that code. Check the email and try again.', { email: 'Check the email.' });
    }
  },
  { auth: 'none', rate: { limit: 20, windowMs: 15 * 60_000, key: 'otp-verify' } }
);

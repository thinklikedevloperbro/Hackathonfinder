import { z } from 'zod';
import { badRequest, readBody, route } from '@/server/api';
import { issueOtp } from '@/server/otp';

const Body = z.object({
  email: z.string().trim().toLowerCase().email('Add a valid email.'),
});

/** Sends (or resends) the 4-digit code. Always vague about whether an account exists. */
export const POST = route(
  async ({ req }) => {
    const { email } = await readBody(req, Body);
    const result = await issueOtp(email);
    if (result === 'rate_limited') throw badRequest('Too many codes. Wait an hour before asking for another.');
    if (result === 'send_failed') throw badRequest('We couldn’t send the email. Check the address and try again.');
    return { ok: true, sent: result === 'sent' };
  },
  { auth: 'none', rate: { limit: 8, windowMs: 60 * 60_000, key: 'otp-send' } }
);

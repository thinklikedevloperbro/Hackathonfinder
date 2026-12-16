import { z } from 'zod';
import { badRequest, readBody, route } from '@/server/api';
import { verifyCode } from '@/server/otp';
import { deviceField, emailField, guardPublicAuth } from '@/server/security/publicAuth';
import { passwordProblem } from '@/server/users';

const Body = z.object({
  email: emailField,
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code.'),
  /** The sign-up form sends the password again: whoever proves the mailbox sets it. */
  password: z.string().max(200).optional(),
  deviceId: deviceField,
});

/** Confirms a sign-up (creating the account) or an old unconfirmed account. The session is created afterwards, on sign-in. */
export const POST = route(
  async ({ req, ip }) => {
    const { email, code, password, deviceId } = await readBody(req, Body);
    await guardPublicAuth({ action: 'otp-verify', ip, path: req.nextUrl.pathname, email, device: deviceId });
    if (password !== undefined) {
      const problem = passwordProblem(password);
      if (problem) throw badRequest(problem, { password: problem });
    }
    const result = await verifyCode(email, code, ip, password);
    switch (result) {
      case 'ok':
        return { ok: true, verified: true };
      case 'too_many':
        throw badRequest('Too many wrong codes. Ask for a new one and try again.', { code: 'Ask for a new code.' });
      case 'expired':
        throw badRequest('That code has expired. Ask for a new one.', { code: 'Ask for a new code.' });
      default:
        // Wrong code and "no such sign-up" look the same, so this can't reveal who has an account.
        throw badRequest('That code isn’t right. Check your email and try again.', { code: 'Check the 6 digits.' });
    }
  },
  { auth: 'none' }
);

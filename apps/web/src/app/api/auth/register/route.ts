import { z } from 'zod';
import { User } from '@hackathonfinder/db';
import { badRequest, conflict, readBody, route } from '@/server/api';
import { issueOtp } from '@/server/otp';
import { hashPassword, passwordProblem, uniqueHandle } from '@/server/users';

const Body = z.object({
  name: z.string().trim().min(2, 'Add your name.').max(80),
  email: z.string().trim().toLowerCase().email('Add a valid email.'),
  password: z.string().min(1, 'Choose a password.'),
});

/** Creates an email-and-password account and emails a 4-digit code. Verification happens before sign-in. */
export const POST = route(
  async ({ req }) => {
    const body = await readBody(req, Body);
    const problem = passwordProblem(body.password);
    if (problem) throw badRequest(problem, { password: problem });
    if (await User.exists({ email: body.email })) {
      throw conflict('An account with this email already exists. Sign in instead, or reset your password.');
    }
    const user = await User.create({
      name: body.name,
      email: body.email,
      passwordHash: await hashPassword(body.password),
      handle: await uniqueHandle(body.name),
      // Always a student: an ADMIN_EMAILS address is promoted only after the email is confirmed.
      role: 'student',
    });
    const sent = await issueOtp(body.email);
    if (sent !== 'sent') console.error('[register] Could not email the verification code:', sent);
    return { ok: true, handle: user.handle, requiresVerification: true, email: body.email, mailSent: sent === 'sent' };
  },
  { auth: 'none', rate: { limit: 5, windowMs: 60 * 60 * 1000, key: 'register' } }
);

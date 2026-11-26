import { z } from 'zod';
import { User } from '@hackathonfinder/db';
import { safeNext } from '@/components/auth/authUtils';
import { readBody, route } from '@/server/api';
import { sendPasswordResetEmail } from '@/server/accountEmails';

const Body = z.object({
  email: z.string().trim().toLowerCase().email('Add a valid email.'),
  next: z.string().optional(),
});

/** Emails a reset link. Always answers the same way, so it can't reveal who has an account. */
export const POST = route(
  async ({ req }) => {
    const { email, next } = await readBody(req, Body);
    const user = await User.findOne({ email, isSample: false, deletedAt: null }).select('+passwordHash');
    // Accounts that only have an OAuth link can use this to set a password too.
    if (user && !user.banned) await sendPasswordResetEmail(user, safeNext(next));
    return { ok: true };
  },
  { auth: 'none', rate: { limit: 5, windowMs: 60 * 60 * 1000, key: 'forgot' } }
);

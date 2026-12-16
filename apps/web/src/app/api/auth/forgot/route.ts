import { z } from 'zod';
import { User } from '@hackathonfinder/db';
import { safeNext } from '@/components/auth/authUtils';
import { readBody, route } from '@/server/api';
import { sendPasswordResetEmail } from '@/server/accountEmails';
import { hit } from '@/server/rateLimit';
import { logSecurityEvent } from '@/server/security/events';
import { deviceField, emailField, guardPublicAuth } from '@/server/security/publicAuth';
import { canonicalEmail } from '@/lib/security/email';

const Body = z.object({
  email: emailField,
  next: z.string().max(500).optional(),
  deviceId: deviceField,
});

/** Emails a reset link. Always answers the same way, so it can't reveal who has an account. */
export const POST = route(
  async ({ req, ip }) => {
    const { email, next, deviceId } = await readBody(req, Body);
    await guardPublicAuth({ action: 'forgot', ip, path: req.nextUrl.pathname, email, device: deviceId });
    // Per mailbox: 3 an hour, silently (the answer stays the same), so nobody can flood an inbox.
    const mailbox = await hit({ key: `auth:forgot:email:${canonicalEmail(email)}`, limit: 3, windowMs: 60 * 60_000 });
    if (!mailbox.allowed) {
      logSecurityEvent({ type: 'rate_limited', reason: 'forgot_mailbox', severity: 'low', ip, email, path: req.nextUrl.pathname });
      return { ok: true };
    }
    const user = await User.findOne({ email, isSample: false, deletedAt: null }).select('+passwordHash');
    // Accounts that only have an OAuth link can use this to set a password too.
    if (user && !user.banned && !user.quarantinedAt) await sendPasswordResetEmail(user, safeNext(next));
    return { ok: true };
  },
  { auth: 'none' }
);

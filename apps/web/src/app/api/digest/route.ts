import { z } from 'zod';
import { CITIES, THEMES } from '@hackathonfinder/shared';
import { DigestSubscriber } from '@hackathonfinder/db';
import { ApiError, readBody, route } from '@/server/api';
import { newDigestToken, sendDigestConfirmation } from '@/server/digest';
import { limitAll } from '@/server/rateLimit';
import { logSecurityEvent } from '@/server/security/events';
import { canonicalEmail, isDisposableEmail, normalizeEmail } from '@/lib/security/email';

const Body = z.object({
  email: z
    .string()
    .max(320)
    .transform((v) => normalizeEmail(v))
    .refine((v) => v !== '', 'Add a valid email.'),
  cities: z.array(z.enum(CITIES.map((c) => c.slug) as [string, ...string[]])).max(CITIES.length).default([]),
  themes: z.array(z.enum(THEMES.map((t) => t.slug) as [string, ...string[]])).max(THEMES.length).default([]),
});

/** Weekly digest sign-up. Sends a confirmation email first (double opt-in). */
export const POST = route(
  async ({ req, user, ip }) => {
    const body = await readBody(req, Body);
    if (isDisposableEmail(body.email)) {
      logSecurityEvent({ type: 'digest.blocked', reason: 'disposable_email', ip, email: body.email, path: req.nextUrl.pathname });
      throw new ApiError(400, 'bad_request', 'Please use a permanent email address.', { email: 'Use a permanent email address.' });
    }
    // Confirmation emails per mailbox: 2 an hour, 4 a day, so this can't flood someone's inbox.
    const mailbox = canonicalEmail(body.email);
    const limited = await limitAll([
      { key: `digest-email:h:${mailbox}`, limit: 2, windowMs: 60 * 60 * 1000 },
      { key: `digest-email:d:${mailbox}`, limit: 4, windowMs: 24 * 60 * 60 * 1000 },
    ]);
    if (!limited.allowed) {
      logSecurityEvent({ type: 'rate_limited', reason: 'digest_mailbox', severity: 'medium', ip, email: body.email, path: req.nextUrl.pathname });
      throw new ApiError(429, 'rate_limited', 'You’re doing that too often. Try again later.', undefined, limited.retryAfterSec);
    }
    const existing = await DigestSubscriber.findOne({ email: body.email });
    if (existing?.confirmedAt && !existing.unsubscribedAt) {
      // Only the address's owner may change what a confirmed subscription sends.
      if (user?.email && user.email.toLowerCase() === body.email) {
        existing.cities = body.cities.length ? body.cities : existing.cities;
        existing.themes = body.themes.length ? body.themes : existing.themes;
        await existing.save();
      }
      return { status: 'subscribed' as const };
    }
    const sub =
      existing ??
      new DigestSubscriber({ email: body.email, token: newDigestToken() });
    sub.cities = body.cities;
    sub.themes = body.themes;
    // An unsubscribed address must click the new confirmation link before mail resumes.
    sub.unsubscribedAt = existing?.unsubscribedAt ?? null;
    sub.confirmedAt = undefined as never;
    sub.token = newDigestToken();
    // Linked to an account only when it's that account's own address.
    if (user && !sub.userId && user.email?.toLowerCase() === body.email) sub.userId = user.id as never;
    await sub.save();
    await sendDigestConfirmation(sub);
    return { status: 'confirm' as const };
  },
  { auth: 'optional', rate: { limit: 5, windowMs: 60 * 60 * 1000, key: 'digest' } }
);

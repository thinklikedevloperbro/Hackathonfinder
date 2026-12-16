import 'server-only';
import crypto from 'node:crypto';
import { connectDb, PendingRegistration, User, type IPendingRegistration } from '@hackathonfinder/db';
import { canonicalEmail } from '@/lib/security/email';
import { ipPrefix } from '@/lib/security/ip';
import { HIGH_RISK, registrationRisk } from '@/lib/security/risk';
import { sendEmail, siteUrl } from './email';
import { hit } from './rateLimit';
import { logSecurityEvent } from './security/events';
import { cleanDeviceId, hashDevice, hashIp, keyedHash, sameHex } from './security/keys';
import { checkPassword, grantsAdmin, hashPassword, uniqueHandle } from './users';

// Email-and-password sign-up, in two steps:
//   1. startRegistration() stores a PendingRegistration (no User, no profile) and emails a code.
//   2. completeRegistration() checks the code and only then creates the User.
// Pending sign-ups expire on their own after 24 hours (TTL index).
//
// Codes: 6 digits from crypto.randomInt, stored only as an HMAC keyed with the server secret,
// valid 10 minutes, single use, 5 attempts, replaced (and the old one invalidated) whenever a
// new one is sent, at most one send a minute and 5 per sign-up.

export const OTP_TTL_MS = 10 * 60_000;
export const OTP_MAX_ATTEMPTS = 5;
export const RESEND_COOLDOWN_MS = 60_000;
export const MAX_SENDS = 5;
const PENDING_TTL_MS = 24 * 60 * 60_000;

export function generateCode(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

function codeHash(pendingId: string, code: string): string {
  return keyedHash('otp-v2', `${pendingId}:${code}`);
}

export type StartResult =
  | { status: 'sent'; resendAfter: number }
  | { status: 'cooldown'; resendAfter: number }
  | { status: 'send_failed'; resendAfter: number }
  | { status: 'exists'; resendAfter: number };

interface StartInput {
  name: string;
  email: string;
  password: string;
  ip: string;
  userAgent?: string | null;
  /** FingerprintJS visitor id from the browser, when it sent one. */
  device?: string;
}

async function sendCodeEmail(to: string, code: string): Promise<boolean> {
  return sendEmail({
    to,
    channel: 'transactional',
    subject: `Your HackathonFinder code: ${code}`,
    text: [
      'Hi!',
      '',
      `Your 6-digit HackathonFinder verification code is ${code}.`,
      '',
      `It works for 10 minutes. Enter it on the site to confirm ${to} and finish signing up.`,
      '',
      'If you didn’t try to sign up, you can ignore this email: no account is created without the code.',
    ].join('\n'),
  });
}

/** Sent instead of a code when the address already has an account, so sign-up can't reveal who has one. */
async function sendAlreadyRegisteredEmail(to: string): Promise<boolean> {
  // One notice per address every 6 hours, so this can't be used to flood someone's inbox.
  if (!(await hit({ key: `exists-notice:${canonicalEmail(to)}`, limit: 1, windowMs: 6 * 60 * 60_000 })).allowed) return true;
  return sendEmail({
    to,
    channel: 'transactional',
    subject: 'You already have a HackathonFinder account',
    text: [
      'Hi!',
      '',
      `Someone (hopefully you) tried to create a HackathonFinder account with ${to}, but this address already has one.`,
      '',
      'Sign in instead, or reset your password if you’ve forgotten it. If this wasn’t you, you can ignore this email.',
    ].join('\n'),
    action: { label: 'Sign in', url: `${siteUrl()}/login?email=${encodeURIComponent(to)}` },
  });
}

/** An existing account that a fresh sign-up may take over: never confirmed, never signed in via OAuth. */
function isAdoptable(user: { emailVerified?: Date | null; providers?: unknown[]; isSample?: boolean; banned?: boolean; quarantinedAt?: Date | null } | null): boolean {
  return Boolean(user && !user.emailVerified && !user.providers?.length && !user.isSample && !user.banned && !user.quarantinedAt);
}

async function existingUser(email: string, canonical: string) {
  return User.findOne({ email: { $in: [...new Set([email, canonical])] }, deletedAt: null })
    .select('email emailVerified providers isSample banned quarantinedAt')
    .lean();
}

export async function startRegistration(input: StartInput): Promise<StartResult> {
  await connectDb();
  const email = input.email;
  const canonical = canonicalEmail(email);
  const now = Date.now();
  const cooldownSec = Math.ceil(RESEND_COOLDOWN_MS / 1000);

  const user = await existingUser(email, canonical);
  if (user && !isAdoptable(user)) {
    logSecurityEvent({ type: 'registration.duplicate', reason: 'existing_account', severity: 'info', ip: input.ip, email });
    // Banned and quarantined accounts get nothing; real ones get a "you already have an account" note.
    const sent = user.banned || user.quarantinedAt ? true : await sendAlreadyRegisteredEmail(user.email ?? email);
    return { status: sent ? 'exists' : 'send_failed', resendAfter: cooldownSec };
  }

  const ipHash = input.ip && input.ip !== 'unknown' ? hashIp(input.ip) : undefined;
  const prefix = input.ip && input.ip !== 'unknown' ? ipPrefix(input.ip) : undefined;
  const device = cleanDeviceId(input.device);
  const deviceHash = device ? hashDevice(device) : undefined;
  const dayAgo = new Date(now - 24 * 60 * 60_000);
  const [recentFromIp, recentFromPrefix, pendingFromDevice, usersFromDevice] = await Promise.all([
    ipHash ? PendingRegistration.countDocuments({ ipHash, createdAt: { $gte: dayAgo } }) : 0,
    prefix ? PendingRegistration.countDocuments({ ipPrefix: prefix, createdAt: { $gte: dayAgo } }) : 0,
    deviceHash ? PendingRegistration.countDocuments({ deviceHash, emailCanonical: { $ne: canonical }, createdAt: { $gte: dayAgo } }) : 0,
    deviceHash ? User.countDocuments({ signupDeviceHash: deviceHash, createdAt: { $gte: dayAgo } }) : 0,
  ]);
  const risk = registrationRisk({
    name: input.name,
    email,
    recentFromIp,
    recentFromPrefix,
    // This sign-up plus the others from the same browser.
    recentFromDevice: deviceHash ? 1 + pendingFromDevice + usersFromDevice : 0,
    hasDevice: Boolean(deviceHash),
    userAgent: input.userAgent,
  });

  const existing = await PendingRegistration.findOne({ emailCanonical: canonical }).lean();
  const passwordHash = await hashPassword(input.password);

  if (existing && existing.expiresAt.getTime() > now) {
    const wait = existing.lastSentAt.getTime() + RESEND_COOLDOWN_MS - now;
    if (wait > 0 || existing.sends >= MAX_SENDS) {
      // Keep the current code; the latest details win (so whoever proves the mailbox sets the password).
      await PendingRegistration.updateOne({ _id: existing._id }, { $set: { name: input.name, passwordHash } });
      return { status: 'cooldown', resendAfter: Math.max(1, Math.ceil((wait > 0 ? wait : existing.expiresAt.getTime() - now) / 1000)) };
    }
  }

  const id = existing && existing.expiresAt.getTime() > now ? existing._id : undefined;
  const code = generateCode();
  const doc = id
    ? await PendingRegistration.findOneAndUpdate(
        { _id: id, sends: { $lt: MAX_SENDS } },
        {
          $set: {
            email,
            name: input.name,
            passwordHash,
            otpHash: 'pending',
            otpExpiresAt: new Date(now + OTP_TTL_MS),
            otpUsedAt: null,
            attempts: 0,
            lastSentAt: new Date(now),
            riskScore: Math.max(risk.score, existing?.riskScore ?? 0),
            riskReasons: [...new Set([...(existing?.riskReasons ?? []), ...risk.reasons])],
          },
          $inc: { sends: 1 },
        },
        { returnDocument: 'after' }
      )
    : await PendingRegistration.findOneAndUpdate(
        // An expired record that the TTL monitor hasn't removed yet is simply overwritten.
        { emailCanonical: canonical },
        {
          $set: {
            email,
            emailCanonical: canonical,
            name: input.name,
            passwordHash,
            otpHash: 'pending',
            otpExpiresAt: new Date(now + OTP_TTL_MS),
            otpUsedAt: null,
            attempts: 0,
            sends: 1,
            lastSentAt: new Date(now),
            ipHash,
            ipPrefix: prefix,
            deviceHash,
            userAgent: input.userAgent?.slice(0, 300),
            riskScore: risk.score,
            riskReasons: risk.reasons,
            expiresAt: new Date(now + PENDING_TTL_MS),
          },
        },
        { upsert: true, returnDocument: 'after' }
      ).catch((err: { code?: number }) => {
        // Two first submissions for the same address at once: the other one won.
        if (err?.code === 11000) return null;
        throw err;
      });
  if (!doc) return { status: 'cooldown', resendAfter: cooldownSec };
  // The hash includes the record id, so it's written once the id is known.
  await PendingRegistration.updateOne({ _id: doc._id }, { $set: { otpHash: codeHash(String(doc._id), code) } });

  logSecurityEvent({
    type: 'registration.started',
    reason: risk.score >= HIGH_RISK ? 'high_risk' : risk.score > 0 ? 'some_risk' : 'clean',
    severity: risk.score >= HIGH_RISK ? 'medium' : 'info',
    ip: input.ip,
    email,
    device,
    meta: { riskScore: risk.score, riskReasons: risk.reasons, name: input.name },
  });

  const sent = await sendCodeEmail(email, code);
  return { status: sent ? 'sent' : 'send_failed', resendAfter: cooldownSec };
}

/** "Resend code" for a pending sign-up. Returns null when there's no pending sign-up for the address. */
export async function resendRegistrationCode(email: string, ip: string): Promise<StartResult | null> {
  await connectDb();
  const canonical = canonicalEmail(email);
  const now = Date.now();
  const existing = await PendingRegistration.findOne({ emailCanonical: canonical, expiresAt: { $gt: new Date(now) } }).lean();
  if (!existing) return null;
  const wait = existing.lastSentAt.getTime() + RESEND_COOLDOWN_MS - now;
  if (wait > 0) return { status: 'cooldown', resendAfter: Math.ceil(wait / 1000) };
  if (existing.sends >= MAX_SENDS) {
    logSecurityEvent({ type: 'otp.send_limit', reason: 'max_sends', severity: 'low', ip, email });
    return { status: 'cooldown', resendAfter: Math.ceil((existing.expiresAt.getTime() - now) / 1000) };
  }
  const code = generateCode();
  // Atomic: concurrent resends can't both pass the cooldown.
  const doc = await PendingRegistration.findOneAndUpdate(
    { _id: existing._id, lastSentAt: existing.lastSentAt, sends: { $lt: MAX_SENDS } },
    {
      $set: { otpHash: codeHash(String(existing._id), code), otpExpiresAt: new Date(now + OTP_TTL_MS), otpUsedAt: null, attempts: 0, lastSentAt: new Date(now) },
      $inc: { sends: 1 },
    },
    { returnDocument: 'after' }
  );
  if (!doc) return { status: 'cooldown', resendAfter: Math.ceil(RESEND_COOLDOWN_MS / 1000) };
  const sent = await sendCodeEmail(existing.email, code);
  return { status: sent ? 'sent' : 'send_failed', resendAfter: Math.ceil(RESEND_COOLDOWN_MS / 1000) };
}

export type CompleteResult = 'ok' | 'invalid' | 'expired' | 'too_many' | 'none';

/**
 * Checks the code and creates the account. `password`, when given (the sign-up form still has
 * it), becomes the account password: whoever proves the mailbox chooses the password, so an
 * attacker who pre-registered someone else's address can't keep a password they know.
 */
export async function completeRegistration(email: string, code: string, ip: string, password?: string): Promise<CompleteResult> {
  await connectDb();
  const canonical = canonicalEmail(email);
  const pending = await PendingRegistration.findOne({ emailCanonical: canonical }).select('+otpHash +passwordHash').lean();
  if (!pending) return 'none';
  if (pending.otpUsedAt || pending.otpExpiresAt.getTime() <= Date.now() || pending.expiresAt.getTime() <= Date.now()) return 'expired';

  // Count the attempt before comparing, atomically: parallel guesses can't exceed the budget.
  const counted = await PendingRegistration.findOneAndUpdate(
    { _id: pending._id, otpUsedAt: null, attempts: { $lt: OTP_MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after', projection: { attempts: 1 } }
  ).lean();
  if (!counted) {
    logSecurityEvent({ type: 'otp.locked', reason: 'too_many_attempts', severity: 'medium', ip, email });
    return 'too_many';
  }

  if (!/^\d{6}$/.test(code) || !sameHex(pending.otpHash, codeHash(String(pending._id), code))) {
    logSecurityEvent({ type: 'otp.failed', reason: 'wrong_code', severity: counted.attempts >= OTP_MAX_ATTEMPTS ? 'medium' : 'low', ip, email, meta: { attempts: counted.attempts } });
    return counted.attempts >= OTP_MAX_ATTEMPTS ? 'too_many' : 'invalid';
  }

  // Single use: only one request can claim the code.
  const claimed = await PendingRegistration.findOneAndUpdate(
    { _id: pending._id, otpUsedAt: null, otpHash: pending.otpHash },
    { $set: { otpUsedAt: new Date() } }
  ).lean();
  if (!claimed) return 'invalid';

  const passwordHash = password ? await hashPassword(password) : pending.passwordHash;
  await createUserFromPending(pending, passwordHash);
  await PendingRegistration.deleteOne({ _id: pending._id });
  logSecurityEvent({ type: 'registration.completed', reason: pending.riskScore >= HIGH_RISK ? 'high_risk' : 'verified', severity: 'info', ip, email, meta: { riskScore: pending.riskScore } });
  return 'ok';
}

async function createUserFromPending(pending: IPendingRegistration, passwordHash: string): Promise<void> {
  const verifiedAt = new Date();
  const role = grantsAdmin({ email: pending.email, emailVerified: verifiedAt }) ? 'admin' : 'student';
  const existing = await User.findOne({ email: { $in: [...new Set([pending.email, pending.emailCanonical])] }, deletedAt: null });
  if (existing) {
    if (!isAdoptable(existing)) return; // Confirmed meanwhile (e.g. via Google): nothing to do.
    // An account from before sign-ups were two-step, never confirmed: confirm it with these details.
    await User.updateOne(
      { _id: existing._id },
      { $set: { name: pending.name, passwordHash, emailVerified: verifiedAt, passwordChangedAt: verifiedAt, role: role === 'admin' ? 'admin' : existing.role, riskScore: pending.riskScore, riskReasons: pending.riskReasons } }
    );
    return;
  }
  await User.create({
    name: pending.name,
    email: pending.email,
    emailVerified: verifiedAt,
    passwordHash,
    handle: await uniqueHandle(pending.name),
    role,
    riskScore: pending.riskScore,
    riskReasons: pending.riskReasons,
    signupDeviceHash: pending.deviceHash,
  });
}

/** For sign-in: true when this email has a pending sign-up whose password matches (so we can say "confirm your email"). */
export async function pendingPasswordMatches(email: string, password: string): Promise<boolean> {
  await connectDb();
  const pending = await PendingRegistration.findOne({ emailCanonical: canonicalEmail(email), expiresAt: { $gt: new Date() }, otpUsedAt: null })
    .select('+passwordHash')
    .lean();
  return Boolean(pending && (await checkPassword(password, pending.passwordHash)));
}

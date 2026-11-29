import 'server-only';
import crypto from 'node:crypto';
import { AuthToken, connectDb, User } from '@hackathonfinder/db';
import { sendEmail } from './email';
import { rateLimit } from './rateLimit';
import { grantsAdmin } from './users';

/** A code works for ten minutes and is retired after five wrong attempts. */
const OTP_TTL = 10 * 60_000;
const MAX_ATTEMPTS = 5;
const DEV_SECRET = 'hackathonfinder-dev-secret-change-me';

export type OtpSendResult = 'sent' | 'send_failed' | 'no_account' | 'not_eligible' | 'rate_limited';
export type OtpVerifyResult = 'ok' | 'invalid' | 'expired' | 'too_many' | 'no_account' | 'already_verified';

/** 0000–9999, always four characters including leading zeroes. */
export function generateOtpCode(): string {
  return String(crypto.randomInt(0, 10_000)).padStart(4, '0');
}

function otpSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET?.trim();
  if (secret) return secret;
  // A known HMAC key would make leaked 4-digit codes trivial to crack offline.
  if (process.env.NODE_ENV === 'production') throw new Error('NEXTAUTH_SECRET is required for email codes.');
  return DEV_SECRET;
}

/** HMAC, not a plain hash: a four-digit code would be trivial to reverse from a leaked hash. */
function hashOtp(userId: string, code: string): string {
  return crypto.createHmac('sha256', otpSecret()).update(`${userId}:${code}`).digest('hex');
}

function sameHash(stored: string, computed: string): boolean {
  const a = Buffer.from(stored, 'hex');
  const b = Buffer.from(computed, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Creates a fresh code, replaces any older unused one, and emails it. */
export async function issueOtp(email: string, code: string = generateOtpCode()): Promise<OtpSendResult> {
  if (!/^\d{4}$/.test(code)) throw new Error('OTP must be four digits.');
  const address = email.trim().toLowerCase();
  // Per mailbox as well as per IP (the route wrapper limits by IP for signed-out calls).
  if (!rateLimit(`otp-email:${address}`, 4, 60 * 60_000)) return 'rate_limited';

  await connectDb();
  const user = await User.findOne({ email: address, deletedAt: null }).select('email emailVerified isSample banned');
  if (!user) return 'no_account';
  // Verified accounts sign in with their password; there is nothing to confirm.
  if (user.emailVerified || user.isSample || user.banned || !user.email) return 'not_eligible';

  await AuthToken.deleteMany({ type: 'verify-email-otp', userId: user._id, usedAt: null });
  await AuthToken.create({
    type: 'verify-email-otp',
    userId: user._id,
    tokenHash: hashOtp(String(user._id), code),
    expiresAt: new Date(Date.now() + OTP_TTL),
    attempts: 0,
  });

  const sent = await sendEmail({
    to: user.email,
    // Signed as "HackathonFinder" from the configured sending mailbox.
    channel: 'transactional',
    subject: `Your HackathonFinder code: ${code}`,
    text: [
      `Hi!`,
      ``,
      `Your 4-digit HackathonFinder verification code is ${code}.`,
      ``,
      `It works for 10 minutes. Enter it on the site to confirm ${user.email} and finish signing up.`,
      ``,
      `If you didn’t ask for this code, you can ignore this email.`,
    ].join('\n'),
  });
  return sent ? 'sent' : 'send_failed';
}

/** Checks a code, marks the token used and confirms the account only on a match. */
export async function verifyOtp(email: string, code: string): Promise<OtpVerifyResult> {
  if (!/^\d{4}$/.test(code)) return 'invalid';
  await connectDb();
  const user = await User.findOne({ email: email.trim().toLowerCase(), deletedAt: null }).select('email emailVerified isSample banned');
  if (!user) return 'no_account';
  if (user.isSample || user.banned || !user.email) return 'no_account';
  if (user.emailVerified) return 'already_verified';

  const token = await AuthToken.findOne({ type: 'verify-email-otp', userId: user._id, usedAt: null, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 });
  if (!token) return 'expired';
  if ((token.attempts ?? 0) >= MAX_ATTEMPTS) {
    await AuthToken.updateOne({ _id: token._id }, { $set: { usedAt: new Date() } });
    return 'too_many';
  }

  if (!sameHash(token.tokenHash, hashOtp(String(user._id), code))) {
    const attempts = (token.attempts ?? 0) + 1;
    await AuthToken.updateOne({ _id: token._id }, { $set: { attempts } });
    if (attempts >= MAX_ATTEMPTS) {
      await AuthToken.updateOne({ _id: token._id }, { $set: { usedAt: new Date() } });
      return 'too_many';
    }
    return 'invalid';
  }

  // Atomic claim: two simultaneous correct submissions can't both confirm the account.
  const claimed = await AuthToken.findOneAndUpdate(
    { _id: token._id, usedAt: null, attempts: { $lt: MAX_ATTEMPTS } },
    { $set: { usedAt: new Date() } }
  );
  if (!claimed) return 'invalid';

  const verifiedAt = new Date();
  await User.updateOne(
    { _id: user._id },
    { $set: { emailVerified: verifiedAt, ...(grantsAdmin({ email: user.email, emailVerified: verifiedAt }) ? { role: 'admin' } : {}) } }
  );
  return 'ok';
}

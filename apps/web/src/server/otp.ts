import 'server-only';
import { AuthToken, connectDb, User } from '@hackathonfinder/db';
import { canonicalEmail } from '@/lib/security/email';
import { sendEmail } from './email';
import { completeRegistration, generateCode, OTP_MAX_ATTEMPTS, OTP_TTL_MS, RESEND_COOLDOWN_MS, resendRegistrationCode } from './registration';
import { hit } from './rateLimit';
import { logSecurityEvent } from './security/events';
import { keyedHash, sameHex } from './security/keys';
import { grantsAdmin, hashPassword } from './users';

// Email codes. New sign-ups are PendingRegistrations (server/registration.ts). Accounts created
// before sign-up became two-step and never confirmed still exist as unverified Users; they get
// the same kind of code here, stored as an AuthToken.

export type OtpSendResult = 'sent' | 'cooldown' | 'send_failed' | 'none';
export type OtpVerifyResult = 'ok' | 'invalid' | 'expired' | 'too_many' | 'none';

export { generateCode as generateOtpCode };

function legacyHash(userId: string, code: string): string {
  return keyedHash('otp-legacy-v2', `${userId}:${code}`);
}

async function legacyUser(email: string) {
  const canonical = canonicalEmail(email);
  return User.findOne({ email: { $in: [...new Set([email, canonical])] }, deletedAt: null }).select('email emailVerified isSample banned quarantinedAt providers');
}

/** Sends a code for a pending sign-up or an old unconfirmed account. Says nothing about whether either exists. */
export async function requestCode(email: string, ip: string): Promise<{ result: OtpSendResult; resendAfter: number }> {
  await connectDb();
  const pending = await resendRegistrationCode(email, ip);
  if (pending) return { result: pending.status === 'exists' ? 'sent' : pending.status, resendAfter: pending.resendAfter };

  const user = await legacyUser(email);
  const cooldown = Math.ceil(RESEND_COOLDOWN_MS / 1000);
  if (!user || user.emailVerified || user.isSample || user.banned || user.quarantinedAt || !user.email) return { result: 'none', resendAfter: cooldown };

  const last = await AuthToken.findOne({ type: 'verify-email-otp', userId: user._id }).sort({ createdAt: -1 }).select('createdAt').lean();
  const wait = last ? new Date(last.createdAt).getTime() + RESEND_COOLDOWN_MS - Date.now() : 0;
  if (wait > 0) return { result: 'cooldown', resendAfter: Math.ceil(wait / 1000) };

  const code = generateCode();
  // A new code invalidates every older one.
  await AuthToken.deleteMany({ type: 'verify-email-otp', userId: user._id });
  await AuthToken.create({
    type: 'verify-email-otp',
    userId: user._id,
    tokenHash: legacyHash(String(user._id), code),
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
    attempts: 0,
  });
  const sent = await sendEmail({
    to: user.email,
    channel: 'transactional',
    subject: `Your HackathonFinder code: ${code}`,
    text: [
      'Hi!',
      '',
      `Your 6-digit HackathonFinder verification code is ${code}.`,
      '',
      `It works for 10 minutes. Enter it on the site to confirm ${user.email}.`,
      '',
      'If you didn’t ask for this code, you can ignore this email.',
    ].join('\n'),
  });
  return { result: sent ? 'sent' : 'send_failed', resendAfter: cooldown };
}

/** Checks a code for a pending sign-up (creating the account) or an old unconfirmed account (confirming it). */
export async function verifyCode(email: string, code: string, ip: string, password?: string): Promise<OtpVerifyResult> {
  await connectDb();
  const pending = await completeRegistration(email, code, ip, password);
  if (pending !== 'none') return pending;

  const user = await legacyUser(email);
  if (!user || user.isSample || user.banned || user.quarantinedAt || !user.email || user.emailVerified) return 'none';
  const token = await AuthToken.findOne({ type: 'verify-email-otp', userId: user._id, usedAt: null, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 });
  if (!token) return 'expired';

  // Count first, atomically, so parallel guesses can't exceed the attempt budget.
  const counted = await AuthToken.findOneAndUpdate(
    { _id: token._id, usedAt: null, attempts: { $lt: OTP_MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' }
  ).lean();
  if (!counted) {
    logSecurityEvent({ type: 'otp.locked', reason: 'too_many_attempts', severity: 'medium', ip, email });
    return 'too_many';
  }
  if (!/^\d{6}$/.test(code) || !sameHex(token.tokenHash, legacyHash(String(user._id), code))) {
    logSecurityEvent({ type: 'otp.failed', reason: 'wrong_code', severity: (counted.attempts ?? 0) >= OTP_MAX_ATTEMPTS ? 'medium' : 'low', ip, email });
    if ((counted.attempts ?? 0) >= OTP_MAX_ATTEMPTS) {
      await AuthToken.updateOne({ _id: token._id }, { $set: { usedAt: new Date() } });
      return 'too_many';
    }
    return 'invalid';
  }
  const claimed = await AuthToken.findOneAndUpdate({ _id: token._id, usedAt: null }, { $set: { usedAt: new Date() } });
  if (!claimed) return 'invalid';

  const verifiedAt = new Date();
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        emailVerified: verifiedAt,
        ...(password ? { passwordHash: await hashPassword(password), passwordChangedAt: verifiedAt } : {}),
        ...(grantsAdmin({ email: user.email, emailVerified: verifiedAt }) ? { role: 'admin' } : {}),
      },
    }
  );
  return 'ok';
}

/** Per-mailbox budget for code emails, so the endpoint can't be used to flood an inbox. */
export async function codeEmailAllowed(email: string): Promise<boolean> {
  const canonical = canonicalEmail(email);
  const [hour, day] = await Promise.all([
    hit({ key: `otp-mail:h:${canonical}`, limit: 4, windowMs: 60 * 60_000 }),
    hit({ key: `otp-mail:d:${canonical}`, limit: 10, windowMs: 24 * 60 * 60_000 }),
  ]);
  return hour.allowed && day.allowed;
}

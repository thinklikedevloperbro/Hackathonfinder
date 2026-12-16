import { z } from 'zod';
import { readBody, route, tooMany } from '@/server/api';
import { codeEmailAllowed, requestCode } from '@/server/otp';
import { logSecurityEvent } from '@/server/security/events';
import { deviceField, emailField, guardPublicAuth } from '@/server/security/publicAuth';

const Body = z.object({ email: emailField, deviceId: deviceField });

/** Sends (or resends) the 6-digit code. The answer never says whether a sign-up or account exists. */
export const POST = route(
  async ({ req, ip }) => {
    const { email, deviceId } = await readBody(req, Body);
    await guardPublicAuth({ action: 'otp-send', ip, path: req.nextUrl.pathname, email, device: deviceId });
    if (!(await codeEmailAllowed(email))) {
      logSecurityEvent({ type: 'rate_limited', reason: 'otp_mailbox', severity: 'medium', ip, email, path: req.nextUrl.pathname });
      throw tooMany(3600, 'Too many codes. Wait an hour before asking for another.');
    }
    const { result, resendAfter } = await requestCode(email, ip);
    if (result === 'send_failed') console.error('[otp] Could not email a verification code.');
    return { ok: true, sent: true, resendAfter };
  },
  { auth: 'none' }
);

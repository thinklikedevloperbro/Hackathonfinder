import { z } from 'zod';
import { badRequest, readBody, route, tooMany } from '@/server/api';
import { codeEmailAllowed } from '@/server/otp';
import { startRegistration } from '@/server/registration';
import { logSecurityEvent } from '@/server/security/events';
import { deviceField, emailField, guardPublicAuth, honeypotField } from '@/server/security/publicAuth';
import { passwordProblem } from '@/server/users';
import { isDisposableEmail } from '@/lib/security/email';
import { cleanText, detectThreats, evidenceExcerpt, nameProblem } from '@/lib/security/input';

const Body = z.object({
  name: z.string().max(200, 'Use at most 60 characters.'),
  email: emailField,
  password: z.string().min(1, 'Choose a password.').max(200),
  website2: honeypotField,
  deviceId: deviceField,
});

/**
 * Step one of email+password sign-up. Nothing is created except a PendingRegistration; the
 * account (and its public profile) only exists once the emailed code is entered. The answer is
 * the same whether or not the address already has an account.
 */
export const POST = route(
  async ({ req, ip }) => {
    const body = await readBody(req, Body);
    const path = req.nextUrl.pathname;
    const device = body.deviceId;
    await guardPublicAuth({ action: 'register', ip, path, email: body.email, device });

    // Bot trap: answer exactly like a real sign-up, but create nothing and send nothing.
    if (body.website2?.trim()) {
      logSecurityEvent({ type: 'registration.blocked', reason: 'honeypot', severity: 'medium', ip, email: body.email, device, path });
      return { ok: true, requiresVerification: true, email: body.email, mailSent: true, resendAfter: 60 };
    }

    const threats = detectThreats(body.name);
    if (threats.length) {
      logSecurityEvent({ type: 'registration.blocked', reason: threats[0], severity: 'medium', ip, email: body.email, device, path, meta: { field: 'name', threats, excerpt: evidenceExcerpt(body.name) } });
    }
    const nameIssue = nameProblem(body.name);
    if (nameIssue) throw badRequest(nameIssue, { name: nameIssue });

    if (isDisposableEmail(body.email)) {
      logSecurityEvent({ type: 'registration.blocked', reason: 'disposable_email', severity: 'medium', ip, email: body.email, device, path });
      const message = 'Please use a permanent email address (your college or personal email). Temporary inboxes aren’t accepted.';
      throw badRequest(message, { email: message });
    }

    const problem = passwordProblem(body.password);
    if (problem) throw badRequest(problem, { password: problem });

    if (!(await codeEmailAllowed(body.email))) {
      logSecurityEvent({ type: 'rate_limited', reason: 'otp_mailbox', severity: 'medium', ip, email: body.email, path });
      throw tooMany(3600, 'We’ve sent several codes to this address already. Please wait an hour and try again.');
    }

    const result = await startRegistration({
      name: cleanText(body.name),
      email: body.email,
      password: body.password,
      ip,
      userAgent: req.headers.get('user-agent'),
      device,
    });
    if (result.status === 'send_failed') console.error('[register] Could not email the verification code.');
    return { ok: true, requiresVerification: true, email: body.email, mailSent: result.status !== 'send_failed', resendAfter: result.resendAfter };
  },
  { auth: 'none' }
);

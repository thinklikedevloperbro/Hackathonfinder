import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import { fromAddress, replyToAddress, type MailChannel } from '@/lib/mailAddresses';
import { appUrl } from './appUrl';

export interface Email {
  to: string;
  subject: string;
  /** Plain text version; also used to build simple HTML. */
  text: string;
  /** Optional call-to-action button. */
  action?: { label: string; url: string };
  /** Changes the sender display name; the mailbox is always the authenticated SMTP_USER. */
  channel?: MailChannel;
  /** Overrides the public hello@ reply-to address. */
  replyTo?: string;
}

export type { MailChannel };

/** Public base URL for links in emails. */
export function siteUrl(): string {
  return appUrl();
}

/** Gmail (or any SMTP server) is the primary transport when its credentials are set. */
export function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim());
}

/** True when at least one real mail transport is available. */
export function mailConfigured(): boolean {
  return smtpConfigured() || Boolean(process.env.RESEND_API_KEY?.trim());
}

function textWithAction(email: Email): string {
  return email.action ? `${email.text}\n\n${email.action.label}: ${email.action.url}` : email.text;
}

function toHtml(email: Email): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const paragraphs = email.text
    .split(/\n\s*\n/)
    .map((p) => `<p style="margin:0 0 16px;line-height:1.55">${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
  // Signboard yellow with black text, as on the site; square-cornered, not a pill.
  // Only http(s) links become buttons.
  const button = email.action && /^https?:\/\//i.test(email.action.url)
    ? `<p style="margin:24px 0"><a href="${esc(email.action.url)}" style="background:#ffc629;color:#16130f;padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:700;display:inline-block">${esc(email.action.label)}</a></p>`
    : '';
  // Mail clients don't render SVG, so the header uses the PNG app icon by absolute URL.
  const header = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px"><tr><td style="padding-right:10px;vertical-align:middle"><img src="${siteUrl()}/brand/icon-192.png" width="40" height="40" alt="" style="display:block;border:0"></td><td style="vertical-align:middle;font-weight:800;font-size:18px">Hackathon<span style="color:#c8261d">Finder</span></td></tr></table>`;
  return `<!doctype html><html><body style="margin:0;background:#f9fafc;font-family:Barlow,Arial,sans-serif;color:#16130f"><div style="max-width:520px;margin:0 auto;padding:32px 24px">${header}${paragraphs}${button}<p style="margin:32px 0 0;font-size:12px;color:#6b6b76">You got this email because of your HackathonFinder account. If it wasn’t you, you can ignore it.</p></div></body></html>`;
}

let transport: Transporter | null = null;

/** One transporter per process; nodemailer opens a fresh connection for each message. */
function smtpTransport(): Transporter {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT?.trim() || 587);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST?.trim() || 'smtp.gmail.com',
      port,
      secure: process.env.SMTP_SECURE?.trim() === 'true' || port === 465,
      auth: { user: process.env.SMTP_USER!.trim(), pass: process.env.SMTP_PASS!.trim() },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }
  return transport;
}

async function sendViaSmtp(email: Email): Promise<boolean> {
  try {
    const info = await smtpTransport().sendMail({
      from: fromAddress(email.channel),
      to: email.to,
      replyTo: email.replyTo ?? replyToAddress(),
      subject: email.subject,
      text: textWithAction(email),
      html: toHtml(email),
    });
    return Boolean(info.messageId);
  } catch (err) {
    // A failed send must never break sign-up or an admin action.
    console.error('[email] SMTP error:', err instanceof Error ? err.message : err);
    return false;
  }
}

/**
 * Sends through SMTP when SMTP_USER/SMTP_PASS are set (Gmail app password), then
 * Resend when RESEND_API_KEY is set. Without either (local development), the
 * email is printed to the server log so links can still be clicked.
 */
export async function sendEmail(email: Email): Promise<boolean> {
  if (smtpConfigured()) return sendViaSmtp(email);
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    // Never print OTPs, reset links or digest tokens to production logs.
    if (process.env.NODE_ENV === 'production') {
      console.error('[email] No mail transport configured; message not sent.');
      return false;
    }
    console.log(`\n[email] To: ${email.to}\n[email] From: ${fromAddress(email.channel)}\n[email] Subject: ${email.subject}\n${textWithAction(email)}\n`);
    return true;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      // A slow mail service must not hold up the page that sent the email.
      signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: fromAddress(email.channel),
        to: email.to,
        reply_to: email.replyTo ?? replyToAddress(),
        subject: email.subject,
        text: textWithAction(email),
        html: toHtml(email),
      }),
    });
    if (!res.ok) console.error('[email] Resend error', res.status, await res.text());
    return res.ok;
  } catch (err) {
    console.error('[email] Could not send:', err instanceof Error ? err.message : err);
    return false;
  }
}

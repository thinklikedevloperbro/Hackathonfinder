import 'server-only';
import { appUrl } from './appUrl';

export interface Email {
  to: string;
  subject: string;
  /** Plain text version; also used to build simple HTML. */
  text: string;
  /** Optional call-to-action button. */
  action?: { label: string; url: string };
}

/** Public base URL for links in emails. */
export function siteUrl(): string {
  return appUrl();
}

function toHtml(email: Email): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const paragraphs = email.text
    .split(/\n\s*\n/)
    .map((p) => `<p style="margin:0 0 16px;line-height:1.55">${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
  // Signboard yellow with black text, as on the site; square-cornered, not a pill.
  const button = email.action
    ? `<p style="margin:24px 0"><a href="${email.action.url}" style="background:#ffc629;color:#16130f;padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:700;display:inline-block">${esc(email.action.label)}</a></p>`
    : '';
  // Mail clients don't render SVG, so the header uses the PNG app icon by absolute URL.
  const header = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px"><tr><td style="padding-right:10px;vertical-align:middle"><img src="${siteUrl()}/brand/icon-192.png" width="40" height="40" alt="" style="display:block;border:0"></td><td style="vertical-align:middle;font-weight:800;font-size:18px">Hackathon<span style="color:#c8261d">Finder</span></td></tr></table>`;
  return `<!doctype html><html><body style="margin:0;background:#f9fafc;font-family:Barlow,Arial,sans-serif;color:#16130f"><div style="max-width:520px;margin:0 auto;padding:32px 24px">${header}${paragraphs}${button}<p style="margin:32px 0 0;font-size:12px;color:#6b6b76">You got this email because of your HackathonFinder account. If it wasn’t you, you can ignore it.</p></div></body></html>`;
}

/**
 * Sends through Resend when RESEND_API_KEY is set. Without it (local development),
 * the email is printed to the server log so links can still be clicked.
 */
export async function sendEmail(email: Email): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`\n[email] To: ${email.to}\n[email] Subject: ${email.subject}\n${email.text}${email.action ? `\n${email.action.label}: ${email.action.url}` : ''}\n`);
    return true;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      // A slow mail service must not hold up the page that sent the email.
      signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'HackathonFinder <hello@hackathonfinder.in>',
        to: email.to,
        subject: email.subject,
        text: email.action ? `${email.text}\n\n${email.action.label}: ${email.action.url}` : email.text,
        html: toHtml(email),
      }),
    });
    if (!res.ok) console.error('[email] Resend error', res.status, await res.text());
    return res.ok;
  } catch (err) {
    console.error('[email] Could not send:', err);
    return false;
  }
}

import { siteConfig } from '../data/siteConfig';

/** Which branded mailbox sends which mail. Callers pick a channel; addresses stay in one place. */
export type MailChannel = 'transactional' | 'alerts';

const TRANSACTIONAL_FROM = 'HackathonFinder <noreply@hackathonfinder.in>';
const ALERTS_FROM = 'HackathonFinder Alerts <alerts@hackathonfinder.in>';

// Older deployments sent everything from the public hello@ inbox. Automated mail must
// come from noreply@ even when a stale EMAIL_FROM/SMTP_FROM is still set on the host.
const LEGACY_PUBLIC_FROM = /hello@hackathonfinder\.in/i;

export function fromAddress(channel: MailChannel = 'transactional'): string {
  if (channel === 'alerts') return process.env.ALERTS_EMAIL_FROM?.trim() || ALERTS_FROM;
  const configured = process.env.EMAIL_FROM?.trim() || process.env.SMTP_FROM?.trim();
  return configured && !LEGACY_PUBLIC_FROM.test(configured) ? configured : TRANSACTIONAL_FROM;
}

/** People reply to automated mail at the public inbox, not at noreply@. */
export function replyToAddress(): string {
  return process.env.REPLY_TO_EMAIL?.trim() || siteConfig.email;
}

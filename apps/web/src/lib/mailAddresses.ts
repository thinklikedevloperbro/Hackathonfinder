import { siteConfig } from '../data/siteConfig';

/**
 * Outgoing mail always comes from the one mailbox that authenticates with the SMTP server.
 * Hostinger (and most hosts) reject a From address that isn't the authenticated account,
 * so channels differ only by display name — never by mailbox.
 */
export type MailChannel = 'transactional' | 'alerts';

const DISPLAY_NAMES: Record<MailChannel, string> = {
  transactional: 'HackathonFinder',
  alerts: 'HackathonFinder Alerts',
};

function sendingMailbox(): string {
  const smtpUser = process.env.SMTP_USER?.trim();
  if (smtpUser) return smtpUser;

  // Resend fallback: the address in EMAIL_FROM must be verified on the domain.
  const configured = process.env.EMAIL_FROM?.trim() || process.env.SMTP_FROM?.trim();
  if (configured) {
    const bracketed = configured.match(/<([^>]+)>/);
    if (bracketed) return bracketed[1];
    return configured;
  }
  return siteConfig.email;
}

/** Same mailbox for every channel; only the name in front of it changes. */
export function fromAddress(channel: MailChannel = 'transactional'): string {
  return `${DISPLAY_NAMES[channel]} <${sendingMailbox()}>`;
}

/** People reply to automated mail at the public inbox, not at the sending mailbox. */
export function replyToAddress(): string {
  return process.env.REPLY_TO_EMAIL?.trim() || siteConfig.email;
}

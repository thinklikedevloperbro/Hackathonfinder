// Email address policy: normalisation, duplicate detection and disposable-provider blocking.
// Pure functions (no database), used on the server and covered by unit tests.
import { DISPOSABLE_DOMAINS_TEXT } from './disposableDomains';

/** Providers that ignore dots in the local part. */
const DOT_INSENSITIVE = new Set(['gmail.com', 'googlemail.com']);
/** Providers where "name+anything@" delivers to "name@". */
const PLUS_ALIAS = new Set(['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'icloud.com', 'me.com', 'proton.me', 'protonmail.com', 'fastmail.com', 'yahoo.com', 'zoho.com']);
const DOMAIN_ALIAS: Record<string, string> = { 'googlemail.com': 'gmail.com' };

let disposable: Set<string> | null = null;
function disposableSet(): Set<string> {
  return (disposable ??= new Set(DISPOSABLE_DOMAINS_TEXT.split('\n')));
}

function listFromEnv(name: string): Set<string> {
  return new Set(
    (process.env[name] ?? '')
      .split(/[\s,]+/)
      .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
      .filter(Boolean)
  );
}

/**
 * Trim, Unicode-normalise (NFKC, so full-width "＠" and look-alike digits collapse) and lowercase.
 * Returns '' for anything that isn't a plain address.
 */
export function normalizeEmail(input: unknown): string {
  if (typeof input !== 'string') return '';
  const email = input.normalize('NFKC').trim().toLowerCase();
  return isPlainEmail(email) ? email : '';
}

/**
 * Stricter than RFC 5322 on purpose: no quoted local parts, comments, IP literals, spaces,
 * control characters or non-ASCII, which is what real students' addresses look like and
 * what keeps odd addresses out of email headers and templates.
 */
export function isPlainEmail(email: string): boolean {
  if (email.length > 254) return false;
  const at = email.lastIndexOf('@');
  if (at < 1 || at !== email.indexOf('@')) return false;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (local.length > 64) return false;
  if (!/^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+$/.test(local) || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (!/^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) return false;
  // Characters that are legal but only ever show up in injection attempts.
  if (/[{}`$|]/.test(local)) return false;
  return true;
}

export function emailDomain(email: string): string {
  return email.slice(email.lastIndexOf('@') + 1).toLowerCase();
}

/**
 * One form per mailbox, for duplicate checks: "Ana.S+hf@googlemail.com" and "anas@gmail.com"
 * are the same inbox. Never used as the address we send to.
 */
export function canonicalEmail(email: string): string {
  const normal = normalizeEmail(email);
  if (!normal) return '';
  const at = normal.lastIndexOf('@');
  let local = normal.slice(0, at);
  let domain = normal.slice(at + 1);
  domain = DOMAIN_ALIAS[domain] ?? domain;
  if (PLUS_ALIAS.has(domain)) local = local.split('+')[0];
  if (DOT_INSENSITIVE.has(domain)) local = local.replace(/\./g, '');
  return `${local}@${domain}`;
}

/**
 * Whether the address belongs to a throwaway-mail service (or any subdomain of one).
 * DISPOSABLE_EMAIL_ALLOWLIST lets specific domains through; DISPOSABLE_EMAIL_BLOCKLIST adds more.
 */
export function isDisposableEmail(email: string): boolean {
  const domain = emailDomain(email);
  if (!domain) return false;
  const allow = listFromEnv('DISPOSABLE_EMAIL_ALLOWLIST');
  const extra = listFromEnv('DISPOSABLE_EMAIL_BLOCKLIST');
  const set = disposableSet();
  const parts = domain.split('.');
  // Check the domain and each parent: "x.guerrillamailblock.com" is caught by "guerrillamailblock.com".
  for (let i = 0; i < parts.length - 1; i++) {
    const candidate = parts.slice(i).join('.');
    if (allow.has(candidate)) return false;
    if (set.has(candidate) || extra.has(candidate)) return true;
  }
  return false;
}

/** "r***t@gmail.com": recognisable in the admin panel without showing the whole address. */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return '';
  const at = email.lastIndexOf('@');
  if (at < 1) return '***';
  const local = email.slice(0, at);
  const shown = local.length <= 2 ? `${local[0]}*` : `${local[0]}${'*'.repeat(Math.min(local.length - 2, 6))}${local[local.length - 1]}`;
  return `${shown}@${email.slice(at + 1)}`;
}

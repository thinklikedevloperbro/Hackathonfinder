// Who may create content, and how much. Applied by route({ content }) to every endpoint that
// posts, replies, messages, votes, cheers, shares or invites.
//
// - The account must have a confirmed email (email+password sign-ups are confirmed before the
//   account even exists; OAuth accounts are confirmed by Google/GitHub).
// - Banned and quarantined accounts can't create anything (checked in route() too).
// - Every account has daily caps; accounts younger than NEW_ACCOUNT_DAYS, and accounts whose
//   sign-up scored as high-risk, get much lower ones. That makes farming many fresh accounts
//   for spam or fake engagement slow and visible.
import { User } from '@hackathonfinder/db';
import { HIGH_RISK } from '@/lib/security/risk';
import { ApiError } from '../api';
import { hit } from '../rateLimit';
import { logSecurityEvent } from './events';

export type ContentKind =
  | 'thread'
  | 'reply'
  | 'vote'
  | 'win'
  | 'cheer'
  | 'team-post'
  | 'team-request'
  | 'invite'
  | 'message'
  | 'report'
  | 'submission'
  | 'save'
  | 'profile'
  | 'upload';

const DAY = 24 * 60 * 60_000;
export const NEW_ACCOUNT_DAYS = 3;

/** Per day: [established account, new account, high-risk account]. */
const DAILY: Record<ContentKind, [number, number, number]> = {
  thread: [20, 3, 1],
  reply: [200, 25, 5],
  vote: [500, 60, 15],
  win: [5, 1, 1],
  cheer: [300, 40, 10],
  'team-post': [10, 2, 1],
  'team-request': [60, 10, 3],
  invite: [60, 10, 3],
  message: [800, 80, 20],
  report: [30, 5, 2],
  submission: [40, 8, 3],
  save: [600, 150, 50],
  profile: [200, 60, 30],
  upload: [30, 10, 4],
};

export type AccountTier = 'established' | 'new' | 'high_risk';

export interface AccountFacts {
  createdAt?: Date | null;
  joinedAt?: Date | null;
  riskScore?: number | null;
  emailVerified?: Date | null;
  providers?: unknown[] | null;
}

export function accountTier(doc: AccountFacts, now = Date.now()): AccountTier {
  if ((doc.riskScore ?? 0) >= HIGH_RISK) return 'high_risk';
  const created = new Date(doc.createdAt ?? doc.joinedAt ?? 0).getTime();
  return now - created < NEW_ACCOUNT_DAYS * DAY ? 'new' : 'established';
}

export function dailyCap(kind: ContentKind, tier: AccountTier): number {
  const [established, fresh, risky] = DAILY[kind];
  return tier === 'high_risk' ? risky : tier === 'new' ? fresh : established;
}

/** A confirmed email, or an OAuth link (Google/GitHub vouched for the person). */
export function isConfirmed(doc: AccountFacts): boolean {
  return Boolean(doc.emailVerified) || Boolean(doc.providers?.length);
}

export async function loadAccountFacts(userId: string) {
  return User.findById(userId).select('createdAt joinedAt riskScore emailVerified providers banned quarantinedAt deletedAt').lean();
}

export async function assertCanCreate(userId: string, kind: ContentKind, ip: string): Promise<AccountTier> {
  const doc = await loadAccountFacts(userId);
  if (!doc || doc.deletedAt) throw new ApiError(401, 'unauthorized', 'Please sign in again.');
  if (doc.banned || doc.quarantinedAt) throw new ApiError(403, 'account_banned', 'Your account is suspended, so it can’t post or change anything.');
  if (!isConfirmed(doc)) {
    throw new ApiError(403, 'email_unverified', 'Confirm your email first. We sent you a code when you signed up.');
  }
  const tier = accountTier(doc);
  const cap = dailyCap(kind, tier);
  const result = await hit({ key: `content:${kind}:u:${userId}`, limit: cap, windowMs: DAY });
  if (!result.allowed) {
    logSecurityEvent({
      type: 'content.cap',
      reason: `${kind}_daily_cap`,
      severity: tier === 'established' ? 'low' : 'medium',
      ip,
      userId,
      meta: { tier, cap },
    });
    throw new ApiError(
      429,
      'rate_limited',
      tier === 'established'
        ? 'You’ve reached today’s limit for this. Try again tomorrow.'
        : 'New accounts have a lower daily limit for this while we make sure they’re real. Try again tomorrow.',
      undefined,
      result.retryAfterSec
    );
  }
  return tier;
}

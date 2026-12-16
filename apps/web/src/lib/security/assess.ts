// Scores an existing account for the "suspicious accounts" review and the investigation script.
// Pure function, unit tested.
import { isDisposableEmail } from './email';
import { registrationRisk } from './risk';

/** Score at which an existing account shows up in the "suspicious accounts" list. */
export const SUSPICIOUS_SCORE = 30;

/** Names from the December 2026 probing campaign, matched ignoring case, spaces and punctuation. */
export const INCIDENT_NAMES = ['hf943b', 'hftpl', 'hfalpha', 'otpprobe', 'qaprobe', 'hfmark7f3a'];

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export interface SuspicionReport {
  score: number;
  reasons: string[];
  disposable: boolean;
  incidentName: boolean;
}

export function assessAccount(u: { name?: string; email?: string | null; riskScore?: number | null; riskReasons?: string[] | null }): SuspicionReport {
  const email = u.email ?? '';
  const risk = registrationRisk({ name: u.name ?? '', email, userAgent: 'browser' });
  const reasons = [...new Set([...(u.riskReasons ?? []), ...risk.reasons])];
  const disposable = Boolean(email) && isDisposableEmail(email);
  const incidentName = INCIDENT_NAMES.includes(squash(u.name ?? ''));
  let score = Math.max(u.riskScore ?? 0, risk.score);
  if (disposable) {
    score += 40;
    reasons.push('disposable_email');
  }
  if (incidentName) {
    score += 50;
    reasons.push('incident_name');
  }
  return { score: Math.min(100, score), reasons, disposable, incidentName };
}

/**
 * Strict enough to act on without a human: a name from the incident, or a throwaway inbox
 * together with probe-style signals. Everything else is only listed for review.
 */
export function isConfirmedAbusive(report: SuspicionReport): boolean {
  return report.incidentName || (report.disposable && report.score >= 60);
}

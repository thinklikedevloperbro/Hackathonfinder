// The security log behind the admin Security page and the alert emails.
// Never stores passwords, codes, tokens or full IP addresses; emails are masked plus a keyed hash.
import { connectDb, isDbConfigured, SecurityEvent, Types, type SecuritySeverity } from '@hackathonfinder/db';
import { canonicalEmail, emailDomain, maskEmail } from '@/lib/security/email';
import { evidenceExcerpt } from '@/lib/security/input';
import { ipPrefix } from '@/lib/security/ip';
import { cleanDeviceId, hashDevice, hashEmail, hashIp } from './keys';

export interface SecurityEventInput {
  type: string;
  reason: string;
  severity?: SecuritySeverity;
  ip?: string;
  email?: string | null;
  userId?: string | null;
  /** The browser's FingerprintJS visitor id (stored only as a keyed hash). */
  device?: string | null;
  path?: string;
  meta?: Record<string, unknown>;
}

// One process-level throttle on writes, so a flood logs a sample instead of millions of rows.
const g = globalThis as typeof globalThis & { __hfSecLog?: Map<string, { n: number; at: number }> };
const recent: Map<string, { n: number; at: number }> = g.__hfSecLog ?? (g.__hfSecLog = new Map());
const PER_MINUTE = 30;

function throttled(key: string): boolean {
  const now = Date.now();
  const entry = recent.get(key);
  if (!entry || now - entry.at > 60_000) {
    recent.set(key, { n: 1, at: now });
    if (recent.size > 20_000) recent.clear();
    return false;
  }
  entry.n++;
  return entry.n > PER_MINUTE;
}

/** Keeps meta small and harmless: short strings, numbers, booleans; nothing secret-looking. */
function cleanMeta(meta: Record<string, unknown> = {}): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta).slice(0, 12)) {
    if (/pass|code|otp|token|secret|cookie|authorization/i.test(k)) continue;
    if (typeof v === 'string') out[k] = evidenceExcerpt(v, 200);
    else if (typeof v === 'number' || typeof v === 'boolean') out[k] = v;
    else if (Array.isArray(v)) out[k] = v.slice(0, 10).map((x) => (typeof x === 'string' ? evidenceExcerpt(x, 60) : x));
  }
  return out;
}

export function securityEventDoc(input: SecurityEventInput) {
  const canonical = input.email ? canonicalEmail(input.email) : '';
  const ip = input.ip && input.ip !== 'unknown' && input.ip !== 'local' ? input.ip : '';
  return {
    type: input.type.slice(0, 60),
    reason: input.reason.slice(0, 60),
    severity: input.severity ?? 'low',
    userId: input.userId && /^[a-f0-9]{24}$/i.test(input.userId) ? new Types.ObjectId(input.userId) : undefined,
    emailMasked: canonical ? maskEmail(input.email!.trim().toLowerCase()) : undefined,
    emailHash: canonical ? hashEmail(canonical) : undefined,
    emailDomain: canonical ? emailDomain(canonical) : undefined,
    ipHash: ip ? hashIp(ip) : undefined,
    ipPrefix: ip ? ipPrefix(ip) : undefined,
    deviceHash: cleanDeviceId(input.device) ? hashDevice(cleanDeviceId(input.device)) : undefined,
    path: input.path?.slice(0, 200),
    meta: cleanMeta(input.meta),
  };
}

/** Records the event without delaying the response or ever throwing. */
export function logSecurityEvent(input: SecurityEventInput): void {
  if (!isDbConfigured()) return;
  if (throttled(`${input.type}:${input.reason}:${input.ip ?? ''}`)) return;
  void (async () => {
    try {
      await connectDb();
      await SecurityEvent.create(securityEventDoc(input));
      if (input.severity === 'high' || input.severity === 'medium') {
        const { maybeSendSecurityAlert } = await import('./alerts');
        await maybeSendSecurityAlert();
      }
    } catch (err) {
      console.error('[security] Could not record an event:', err instanceof Error ? err.message : err);
    }
  })();
}

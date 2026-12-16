// Keyed hashes for security records. Server-side only (imported by server modules); it has no
// 'server-only' import so the unit tests can load it.
import crypto from 'node:crypto';

const DEV_SECRET = 'hackathonfinder-dev-secret-change-me';

/** SECURITY_HASH_SECRET if set, else NEXTAUTH_SECRET. Production refuses to run on the dev default. */
export function securitySecret(): string {
  const secret = process.env.SECURITY_HASH_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') throw new Error('NEXTAUTH_SECRET (or SECURITY_HASH_SECRET) is required.');
  return DEV_SECRET;
}

/** HMAC-SHA256 with a purpose label, so a hash made for one use can't be replayed in another. */
export function keyedHash(purpose: string, value: string): string {
  return crypto.createHmac('sha256', securitySecret()).update(`${purpose}\u0000${value}`).digest('hex');
}

export const hashIp = (ip: string) => keyedHash('ip', ip);
export const hashEmail = (canonical: string) => keyedHash('email', canonical);

/** FingerprintJS visitor ids look like 20–32 alphanumerics; anything else is ignored. */
export function cleanDeviceId(value: unknown): string {
  return typeof value === 'string' && /^[A-Za-z0-9]{8,64}$/.test(value) ? value : '';
}
export const hashDevice = (deviceId: string) => keyedHash('device', deviceId);

export function sameHex(a: string | undefined | null, b: string): boolean {
  if (!a) return false;
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}

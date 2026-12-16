import 'server-only';
import { z } from 'zod';
import { normalizeEmail } from '@/lib/security/email';
import { ipPrefix } from '@/lib/security/ip';
import { forbidden, tooMany } from '../api';
import { hit, type LimitRule } from '../rateLimit';
import { findBlock } from './blocks';
import { logSecurityEvent } from './events';
import { cleanDeviceId, hashDevice } from './keys';

/** An email field: normalised (NFKC, trimmed, lowercased) and strictly checked. */
export const emailField = z
  .string()
  .max(320, 'Add a valid email.')
  .transform((v) => normalizeEmail(v))
  .refine((v) => v !== '', 'Add a valid email.');

/**
 * Hidden trap field on the sign-up form. People never see it; bots that fill every input do.
 * Anything in it marks the request as automated.
 */
export const honeypotField = z.string().max(500).optional();

/** The FingerprintJS visitor id from the browser. Malformed values are dropped, never an error. */
export const deviceField = z
  .unknown()
  .optional()
  .transform((v) => cleanDeviceId(v) || undefined);

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

/** The limits for each public auth action: per IP, per network (/24 or /48) and per email. */
export function authLimits(action: 'register' | 'otp-send' | 'otp-verify' | 'forgot' | 'reset', ip: string, email?: string, device?: string): LimitRule[] {
  const net = ipPrefix(ip);
  // Per browser too: one device rotating IPs (proxies, mobile data) still hits these.
  const dev = device ? hashDevice(device).slice(0, 32) : '';
  const perDevice: Record<typeof action, LimitRule[]> = {
    register: [
      { key: `auth:register:dev:${dev}`, limit: 3, windowMs: HOUR },
      { key: `auth:register:dev-day:${dev}`, limit: 6, windowMs: DAY },
    ],
    'otp-send': [{ key: `auth:otp-send:dev:${dev}`, limit: 8, windowMs: HOUR }],
    'otp-verify': [{ key: `auth:otp-verify:dev:${dev}`, limit: 15, windowMs: 15 * 60_000 }],
    forgot: [{ key: `auth:forgot:dev:${dev}`, limit: 5, windowMs: HOUR }],
    reset: [],
  };
  const rules: Record<typeof action, LimitRule[]> = {
    register: [
      { key: `auth:register:ip:${ip}`, limit: 5, windowMs: HOUR },
      { key: `auth:register:ip-day:${ip}`, limit: 15, windowMs: DAY },
      { key: `auth:register:net:${net}`, limit: 30, windowMs: HOUR },
      ...(email ? [{ key: `auth:register:email:${email}`, limit: 4, windowMs: HOUR }] : []),
    ],
    'otp-send': [
      { key: `auth:otp-send:ip:${ip}`, limit: 10, windowMs: HOUR },
      { key: `auth:otp-send:net:${net}`, limit: 40, windowMs: HOUR },
    ],
    'otp-verify': [
      { key: `auth:otp-verify:ip:${ip}`, limit: 20, windowMs: 15 * 60_000 },
      { key: `auth:otp-verify:ip-day:${ip}`, limit: 80, windowMs: DAY },
      ...(email ? [{ key: `auth:otp-verify:email:${email}`, limit: 10, windowMs: 15 * 60_000 }] : []),
    ],
    forgot: [
      { key: `auth:forgot:ip:${ip}`, limit: 5, windowMs: HOUR },
      { key: `auth:forgot:net:${net}`, limit: 20, windowMs: HOUR },
    ],
    reset: [{ key: `auth:reset:ip:${ip}`, limit: 10, windowMs: HOUR }],
  };
  return dev ? [...rules[action], ...perDevice[action]] : rules[action];
}

interface GuardInput {
  action: 'register' | 'otp-send' | 'otp-verify' | 'forgot' | 'reset';
  ip: string;
  path: string;
  email?: string;
  /** FingerprintJS visitor id, when the browser sent one. */
  device?: string;
}

/** Blocks, then rate limits. Throws an ApiError when refused. */
export async function guardPublicAuth(input: GuardInput): Promise<void> {
  const device = cleanDeviceId(input.device) || undefined;
  const blocked = await findBlock({ ip: input.ip, email: input.email, device });
  if (blocked) {
    logSecurityEvent({ type: 'block.hit', reason: `blocked_${blocked}`, severity: 'low', ip: input.ip, email: input.email, device, path: input.path });
    throw forbidden('Sign-up and sign-in are temporarily blocked from here. Contact us if you think this is a mistake.');
  }
  for (const rule of authLimits(input.action, input.ip, input.email, device)) {
    const result = await hit(rule);
    if (!result.allowed) {
      logSecurityEvent({ type: 'rate_limited', reason: `${input.action}_${rule.key.split(':')[2]}`, severity: 'medium', ip: input.ip, email: input.email, device, path: input.path, meta: { limit: rule.limit } });
      throw tooMany(result.retryAfterSec, 'Too many attempts. Please wait a while and try again.');
    }
  }
}

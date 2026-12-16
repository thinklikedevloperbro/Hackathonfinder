// Rate limits shared by every server process through MongoDB (RateLimitBucket), so a restart,
// a second instance or a serverless cold start doesn't reset them. Each check is an atomic
// upsert-and-increment, so concurrent requests can't slip past the limit together.
//
// The count is a sliding-window estimate: the current fixed window plus the previous one,
// weighted by how much of it still overlaps. That avoids the 2x burst a plain fixed window
// allows at its edges.
//
// Falls back to an in-process limiter only when no database is configured (local scripts,
// unit tests) or MongoDB is briefly unreachable, and says so in the log.
// Server-side only; no 'server-only' import so the unit tests can load it.
import { connectDb, isDbConfigured, RateLimitBucket } from '@hackathonfinder/db';

export interface LimitRule {
  key: string;
  limit: number;
  windowMs: number;
}

export interface LimitResult {
  allowed: boolean;
  /** Seconds until another attempt is likely to be allowed. */
  retryAfterSec: number;
  /** The rule that refused, when one did. */
  key?: string;
}

// ---------- In-process fallback ----------

const g = globalThis as typeof globalThis & { __hfRate?: Map<string, number[]>; __hfRateWarned?: boolean };
const memory: Map<string, number[]> = g.__hfRate ?? (g.__hfRate = new Map());

function memoryHit(rule: LimitRule, now: number): LimitResult {
  const hits = (memory.get(rule.key) ?? []).filter((t) => now - t < rule.windowMs);
  if (hits.length >= rule.limit) {
    memory.set(rule.key, hits);
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((hits[0] + rule.windowMs - now) / 1000)), key: rule.key };
  }
  hits.push(now);
  memory.set(rule.key, hits);
  if (memory.size > 50_000) for (const [k, v] of memory) if (!v.length || now - v[v.length - 1] > 3_600_000) memory.delete(k);
  return { allowed: true, retryAfterSec: 0 };
}

function warnFallback(err?: unknown) {
  if (g.__hfRateWarned) return;
  g.__hfRateWarned = true;
  console.warn('[rate-limit] Using the in-process limiter:', err instanceof Error ? err.message : 'no database configured');
}

// ---------- Shared (MongoDB) limiter ----------

/** Mongo keys are capped; long keys (e.g. a URL) are shortened deterministically. */
function bucketKey(key: string, windowMs: number, window: number): string {
  const k = key.length > 300 ? `${key.slice(0, 200)}#${simpleHash(key)}` : key;
  return `${k}|${windowMs}|${window}`;
}

function simpleHash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

async function increment(key: string, expiresAt: Date): Promise<number> {
  for (let attempt = 0; ; attempt++) {
    try {
      const doc = await RateLimitBucket.findOneAndUpdate(
        { key },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
        { upsert: true, returnDocument: 'after', projection: { count: 1 } }
      ).lean();
      return doc?.count ?? 1;
    } catch (err) {
      // Two first hits racing on the same new window: one upsert loses with E11000; retry once.
      if (attempt === 0 && (err as { code?: number }).code === 11000) continue;
      throw err;
    }
  }
}

async function dbHit(rule: LimitRule, now: number): Promise<LimitResult> {
  const window = Math.floor(now / rule.windowMs);
  const windowStart = window * rule.windowMs;
  const expiresAt = new Date(windowStart + 2 * rule.windowMs + 60_000);
  const [count, previous] = await Promise.all([
    increment(bucketKey(rule.key, rule.windowMs, window), expiresAt),
    RateLimitBucket.findOne({ key: bucketKey(rule.key, rule.windowMs, window - 1) }, { count: 1 }).lean(),
  ]);
  const overlap = 1 - (now - windowStart) / rule.windowMs;
  const estimate = count + Math.floor((previous?.count ?? 0) * overlap);
  if (estimate > rule.limit) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((windowStart + rule.windowMs - now) / 1000)), key: rule.key };
  }
  return { allowed: true, retryAfterSec: 0 };
}

/** Counts one hit against `rule`. */
export async function hit(rule: LimitRule): Promise<LimitResult> {
  const now = Date.now();
  if (!isDbConfigured()) {
    warnFallback();
    return memoryHit(rule, now);
  }
  try {
    await connectDb();
    return await dbHit(rule, now);
  } catch (err) {
    warnFallback(err);
    return memoryHit(rule, now);
  }
}

/**
 * Looks at `rule` without counting a hit: refuses only if the next hit would be over the limit.
 * Used where only failures should count (sign-in: check first, count wrong passwords after).
 */
export async function peek(rule: LimitRule): Promise<LimitResult> {
  const now = Date.now();
  const memoryPeek = (): LimitResult => {
    const hits = (memory.get(rule.key) ?? []).filter((t) => now - t < rule.windowMs);
    return hits.length >= rule.limit
      ? { allowed: false, retryAfterSec: Math.max(1, Math.ceil((hits[0] + rule.windowMs - now) / 1000)), key: rule.key }
      : { allowed: true, retryAfterSec: 0 };
  };
  if (!isDbConfigured()) {
    warnFallback();
    return memoryPeek();
  }
  try {
    await connectDb();
    const window = Math.floor(now / rule.windowMs);
    const windowStart = window * rule.windowMs;
    const [current, previous] = await Promise.all([
      RateLimitBucket.findOne({ key: bucketKey(rule.key, rule.windowMs, window) }, { count: 1 }).lean(),
      RateLimitBucket.findOne({ key: bucketKey(rule.key, rule.windowMs, window - 1) }, { count: 1 }).lean(),
    ]);
    const overlap = 1 - (now - windowStart) / rule.windowMs;
    const estimate = (current?.count ?? 0) + Math.floor((previous?.count ?? 0) * overlap);
    if (estimate >= rule.limit) {
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((windowStart + rule.windowMs - now) / 1000)), key: rule.key };
    }
    return { allowed: true, retryAfterSec: 0 };
  } catch (err) {
    warnFallback(err);
    return memoryPeek();
  }
}

/** Peeks at every rule and returns the first that would refuse, without counting anything. */
export async function peekAll(rules: LimitRule[]): Promise<LimitResult> {
  const results = await Promise.all(rules.map(peek));
  return results.find((r) => !r.allowed) ?? { allowed: true, retryAfterSec: 0 };
}

/** Returns true if this hit is allowed: at most `limit` hits per `windowMs` for `key`. */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  return (await hit({ key, limit, windowMs })).allowed;
}

/**
 * Checks every rule (per IP, per account, per email, …) and stops at the first that refuses.
 * All rules are counted up to that point, so hammering one dimension still costs the others.
 */
export async function limitAll(rules: LimitRule[]): Promise<LimitResult> {
  for (const rule of rules) {
    const result = await hit(rule);
    if (!result.allowed) return result;
  }
  return { allowed: true, retryAfterSec: 0 };
}

// ---------- Lockouts (cooldowns) ----------

/** Puts `key` in a cooldown for `ms` (e.g. after too many wrong passwords). */
export async function lockFor(key: string, ms: number): Promise<void> {
  const until = new Date(Date.now() + ms);
  if (!isDbConfigured()) {
    memory.set(`lock|${key}`, [until.getTime()]);
    return;
  }
  try {
    await connectDb();
    await RateLimitBucket.updateOne({ key: `lock|${key}` }, { $set: { count: 1, expiresAt: until } }, { upsert: true });
  } catch (err) {
    warnFallback(err);
    memory.set(`lock|${key}`, [until.getTime()]);
  }
}

/** Seconds left on a cooldown, or 0. */
export async function lockedFor(key: string): Promise<number> {
  const now = Date.now();
  const fromMemory = memory.get(`lock|${key}`)?.[0] ?? 0;
  if (!isDbConfigured()) return fromMemory > now ? Math.ceil((fromMemory - now) / 1000) : 0;
  try {
    await connectDb();
    // TTL deletion can lag by a minute, so the expiry is checked here too.
    const doc = await RateLimitBucket.findOne({ key: `lock|${key}`, expiresAt: { $gt: new Date(now) } }, { expiresAt: 1 }).lean();
    const until = Math.max(doc ? new Date(doc.expiresAt).getTime() : 0, fromMemory);
    return until > now ? Math.ceil((until - now) / 1000) : 0;
  } catch {
    return fromMemory > now ? Math.ceil((fromMemory - now) / 1000) : 0;
  }
}

export async function unlock(key: string): Promise<void> {
  memory.delete(`lock|${key}`);
  if (!isDbConfigured()) return;
  try {
    await connectDb();
    await RateLimitBucket.deleteOne({ key: `lock|${key}` });
  } catch {
    // Expires on its own.
  }
}

/** Test helper: forget the in-process state. */
export function resetMemoryLimiter(): void {
  memory.clear();
}

/**
 * In-process only, synchronous. For high-volume, low-risk counters (analytics beacons) where a
 * database write per hit would cost more than the abuse it prevents. Never use it for auth or content.
 */
export function rateLimitLocal(key: string, limit: number, windowMs: number): boolean {
  return memoryHit({ key: `local|${key}`, limit, windowMs }, Date.now()).allowed;
}

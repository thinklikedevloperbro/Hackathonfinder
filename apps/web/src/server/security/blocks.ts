// Temporary blocks on an IP, email, email domain or account, set from the admin Security page.
import { connectDb, isDbConfigured, SecurityBlock, type SecurityBlockKind } from '@hackathonfinder/db';
import { canonicalEmail, emailDomain } from '@/lib/security/email';
import { cleanDeviceId, hashDevice, hashEmail, hashIp } from './keys';

export interface BlockSubject {
  ip?: string;
  email?: string | null;
  userId?: string | null;
  device?: string | null;
}

// Checked on many requests, so the active list is cached briefly in each process.
const g = globalThis as typeof globalThis & { __hfBlocks?: { at: number; keys: Set<string> } };
const TTL = 30_000;

export function blockValue(kind: SecurityBlockKind, raw: string): string {
  const v = raw.trim().toLowerCase();
  if (kind === 'ip') return hashIp(v);
  if (kind === 'email') return hashEmail(canonicalEmail(v) || v);
  if (kind === 'domain') return v.replace(/^@/, '');
  // Device blocks are created from a stored hash (admins never see raw visitor ids).
  if (kind === 'device') return raw.trim();
  return v;
}

async function activeKeys(): Promise<Set<string>> {
  const cached = g.__hfBlocks;
  if (cached && Date.now() - cached.at < TTL) return cached.keys;
  await connectDb();
  const docs = await SecurityBlock.find({ expiresAt: { $gt: new Date() } }, { kind: 1, value: 1 }).limit(20_000).lean();
  const keys = new Set(docs.map((d) => `${d.kind}:${d.value}`));
  g.__hfBlocks = { at: Date.now(), keys };
  return keys;
}

export function invalidateBlockCache(): void {
  g.__hfBlocks = undefined;
}

/** The kind of block that applies, or null. Never throws (a broken lookup doesn't lock everyone out). */
export async function findBlock(subject: BlockSubject): Promise<SecurityBlockKind | null> {
  if (!isDbConfigured()) return null;
  try {
    const keys = await activeKeys();
    if (!keys.size) return null;
    if (subject.ip && subject.ip !== 'unknown' && keys.has(`ip:${hashIp(subject.ip)}`)) return 'ip';
    if (subject.userId && keys.has(`user:${subject.userId}`)) return 'user';
    const device = cleanDeviceId(subject.device);
    if (device && keys.has(`device:${hashDevice(device)}`)) return 'device';
    if (subject.email) {
      const canonical = canonicalEmail(subject.email);
      if (canonical && keys.has(`email:${hashEmail(canonical)}`)) return 'email';
      const domain = emailDomain(canonical || subject.email);
      const parts = domain.split('.');
      for (let i = 0; i < parts.length - 1; i++) if (keys.has(`domain:${parts.slice(i).join('.')}`)) return 'domain';
    }
    return null;
  } catch (err) {
    console.error('[security] Block lookup failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

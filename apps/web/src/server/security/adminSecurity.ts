import 'server-only';
import {
  AdminAction,
  ContentFlag,
  PendingRegistration,
  Reply,
  SecurityBlock,
  SecurityEvent,
  TeamPost,
  Thread,
  Types,
  User,
  Win,
  type SecurityBlockKind,
} from '@hackathonfinder/db';
import { canonicalEmail, maskEmail, normalizeEmail } from '@/lib/security/email';
import { parseIp, ipPrefix } from '@/lib/security/ip';
import { assessAccount } from '@/lib/security/assess';
import { forbidden, notFound } from '../api';
import { audit, hideUserContent, otherAdmins, restoreUserContent } from '../admin';
import type { SessionUser } from '../auth';
import { isAdminEmail } from '../users';
import { blockValue, invalidateBlockCache } from './blocks';
import { logSecurityEvent } from './events';
import { hashEmail, hashIp } from './keys';

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

export { SUSPICIOUS_SCORE, INCIDENT_NAMES, assessAccount } from '@/lib/security/assess';

// ---------- Overview ----------

/** Which proxy headers reach the app, so TRUST_PROXY_HEADER can be set correctly. Prefixes only. */
export function proxyDiagnostics(get: (name: string) => string | null) {
  const describe = (v: string | null) => {
    const ip = parseIp(v);
    return ip ? ipPrefix(ip) : v ? 'present (not an IP)' : 'absent';
  };
  const xff = (get('x-forwarded-for') ?? '').split(',').map((p) => p.trim()).filter(Boolean);
  return {
    'x-real-ip': describe(get('x-real-ip')),
    'cf-connecting-ip': describe(get('cf-connecting-ip')),
    'x-forwarded-for': xff.length ? xff.map((p) => describe(p)).join(' , ') : 'absent',
  };
}

export async function securityOverview(get?: (name: string) => string | null) {
  const now = Date.now();
  const day = new Date(now - DAY);
  const week = new Date(now - 7 * DAY);
  const count = (filter: Record<string, unknown>) => SecurityEvent.countDocuments(filter);
  const [
    events24h,
    blockedDisposable24h,
    blockedDisposable7d,
    otpFailed24h,
    otpLocked24h,
    rateLimited24h,
    malicious24h,
    malicious7d,
    botTrapped24h,
    loginFailed24h,
    registrations24h,
    pending,
    pendingHighRisk,
    quarantined,
    activeBlocks,
    byReason,
    timeline,
  ] = await Promise.all([
    count({ createdAt: { $gte: day } }),
    count({ createdAt: { $gte: day }, reason: 'disposable_email' }),
    count({ createdAt: { $gte: week }, reason: 'disposable_email' }),
    count({ createdAt: { $gte: day }, type: 'otp.failed' }),
    count({ createdAt: { $gte: day }, type: 'otp.locked' }),
    count({ createdAt: { $gte: day }, type: 'rate_limited' }),
    count({ createdAt: { $gte: day }, type: { $in: ['input.malicious', 'registration.blocked'] }, reason: { $nin: ['disposable_email', 'honeypot'] } }),
    count({ createdAt: { $gte: week }, type: { $in: ['input.malicious', 'registration.blocked'] }, reason: { $nin: ['disposable_email', 'honeypot'] } }),
    count({ createdAt: { $gte: day }, reason: 'honeypot' }),
    count({ createdAt: { $gte: day }, type: { $in: ['login.failed', 'login.locked'] } }),
    count({ createdAt: { $gte: day }, type: 'registration.started' }),
    PendingRegistration.countDocuments({ expiresAt: { $gt: new Date() } }),
    PendingRegistration.countDocuments({ expiresAt: { $gt: new Date() }, riskScore: { $gte: 50 } }),
    User.countDocuments({ quarantinedAt: { $ne: null } }),
    SecurityBlock.countDocuments({ expiresAt: { $gt: new Date() } }),
    SecurityEvent.aggregate<{ _id: { type: string; reason: string }; n: number; last: Date }>([
      { $match: { createdAt: { $gte: week } } },
      { $group: { _id: { type: '$type', reason: '$reason' }, n: { $sum: 1 }, last: { $max: '$createdAt' } } },
      { $sort: { n: -1 } },
      { $limit: 25 },
    ]),
    SecurityEvent.aggregate<{ _id: string; n: number; high: number }>([
      { $match: { createdAt: { $gte: week }, severity: { $in: ['medium', 'high'] } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
          n: { $sum: 1 },
          high: { $sum: { $cond: [{ $eq: ['$severity', 'high'] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);
  return {
    stats: {
      events24h,
      blockedDisposable24h,
      blockedDisposable7d,
      otpFailed24h,
      otpLocked24h,
      rateLimited24h,
      malicious24h,
      malicious7d,
      botTrapped24h,
      loginFailed24h,
      registrations24h,
      pending,
      pendingHighRisk,
      quarantined,
      activeBlocks,
    },
    byReason: byReason.map((r) => ({ type: r._id.type, reason: r._id.reason, count: r.n, last: r.last })),
    timeline: timeline.map((t) => ({ day: t._id, count: t.n, high: t.high })),
    config: {
      proxyHeader: process.env.TRUST_PROXY_HEADER || 'x-real-ip (default)',
      alerts: process.env.SECURITY_ALERTS !== 'off',
      proxyHeaders: get ? proxyDiagnostics(get) : null,
    },
  };
}

// ---------- Events ----------

export interface EventQuery {
  type?: string;
  reason?: string;
  severity?: string;
  /** An exact email or IP: matched through its keyed hash, never stored in the clear. */
  q?: string;
  userId?: string;
  page: number;
  limit: number;
}

/** Turns an admin's search (exact email, IP or account id) into a filter. */
function subjectFilter(q: string | undefined): Record<string, unknown> | null {
  const v = q?.trim();
  if (!v) return null;
  const email = normalizeEmail(v);
  if (email) return { emailHash: hashEmail(canonicalEmail(email)) };
  const ip = parseIp(v);
  if (ip) return { ipHash: hashIp(ip) };
  if (/^[a-f0-9]{24}$/i.test(v)) return { userId: new Types.ObjectId(v) };
  // "device:1a2b3c4d": the short device id shown in the log.
  const dev = v.match(/^device:([a-f0-9]{6,64})$/i);
  if (dev) return { deviceHash: new RegExp(`^${dev[1].toLowerCase()}`) };
  if (/^[\d.]+\.0\/24$|::\/48$/.test(v)) return { ipPrefix: v };
  // A domain: events for addresses at it.
  if (/^@?[a-z0-9.-]+\.[a-z]{2,}$/i.test(v)) return { emailDomain: v.replace(/^@/, '').toLowerCase() };
  return { _id: null };
}

export async function listSecurityEvents(query: EventQuery) {
  const filter: Record<string, unknown> = {};
  if (query.type) filter.type = query.type;
  if (query.reason) filter.reason = query.reason;
  if (query.severity) filter.severity = query.severity;
  if (query.userId && /^[a-f0-9]{24}$/i.test(query.userId)) filter.userId = new Types.ObjectId(query.userId);
  Object.assign(filter, subjectFilter(query.q) ?? {});
  const [total, rows] = await Promise.all([
    SecurityEvent.countDocuments(filter),
    SecurityEvent.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .select('-emailHash -ipHash')
      .lean(),
  ]);
  return {
    items: rows.map((e) => ({
      id: String(e._id),
      type: e.type,
      reason: e.reason,
      severity: e.severity,
      userId: e.userId ? String(e.userId) : null,
      email: e.emailMasked ?? '',
      domain: e.emailDomain ?? '',
      network: e.ipPrefix ?? '',
      device: e.deviceHash ? e.deviceHash.slice(0, 10) : '',
      path: e.path ?? '',
      meta: e.meta ?? {},
      at: e.createdAt,
    })),
    total,
    page: query.page,
    pages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

// ---------- Pending sign-ups ----------

export async function listPending(page: number, limit: number) {
  const filter = { expiresAt: { $gt: new Date() } };
  const [total, rows] = await Promise.all([
    PendingRegistration.countDocuments(filter),
    PendingRegistration.find(filter).sort({ riskScore: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
  ]);
  return {
    items: rows.map((p) => ({
      id: String(p._id),
      name: p.name,
      email: maskEmail(p.email),
      domain: p.email.split('@')[1] ?? '',
      network: p.ipPrefix ?? '',
      riskScore: p.riskScore,
      riskReasons: p.riskReasons,
      sends: p.sends,
      attempts: p.attempts,
      createdAt: p.createdAt,
      expiresAt: p.expiresAt,
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function deletePending(id: string, admin: SessionUser) {
  const doc = await PendingRegistration.findByIdAndDelete(id).lean();
  if (!doc) throw notFound('That pending sign-up');
  await audit(admin, 'security.pending.delete', 'pending', id, `Discarded pending sign-up ${maskEmail(doc.email)} (“${doc.name}”)`, {
    riskScore: doc.riskScore,
    riskReasons: doc.riskReasons,
  });
  return { ok: true };
}

// ---------- Suspicious accounts ----------

export async function listSuspiciousAccounts(opts: { days: number; minScore: number; includeQuarantined: boolean }) {
  const since = new Date(Date.now() - opts.days * DAY);
  const filter: Record<string, unknown> = { isSample: { $ne: true }, deletedAt: null, $or: [{ createdAt: { $gte: since } }, { riskScore: { $gte: opts.minScore } }] };
  if (!opts.includeQuarantined) filter.quarantinedAt = null;
  const users = await User.find(filter)
    .select('name handle email emailVerified role banned quarantinedAt quarantineReason riskScore riskReasons createdAt lastLoginAt providers image college bio +signupDeviceHash')
    .sort({ createdAt: -1 })
    .limit(5000)
    .lean();
  const flagged = users
    .map((u) => ({ u, a: assessAccount(u) }))
    .filter(({ u, a }) => a.score >= opts.minScore || (opts.includeQuarantined && u.quarantinedAt))
    .sort((x, y) => y.a.score - x.a.score)
    .slice(0, 300);
  const ids = flagged.map(({ u }) => u._id);
  // Accounts created from the same browser (FingerprintJS), across all time.
  const deviceHashes = [...new Set(flagged.map(({ u }) => u.signupDeviceHash).filter(Boolean))] as string[];
  const deviceRows = deviceHashes.length
    ? await User.aggregate<{ _id: string; n: number }>([{ $match: { signupDeviceHash: { $in: deviceHashes } } }, { $group: { _id: '$signupDeviceHash', n: { $sum: 1 } } }])
    : [];
  const perDevice = new Map(deviceRows.map((r) => [r._id, r.n]));
  const [threads, replies, wins, posts, flags, events] = await Promise.all([
    countBy(Thread, 'authorId', ids),
    countBy(Reply, 'authorId', ids),
    countBy(Win, 'authorId', ids),
    countBy(TeamPost, 'authorId', ids),
    countBy(ContentFlag, 'userId', ids),
    countBy(SecurityEvent, 'userId', ids),
  ]);
  return {
    items: flagged.map(({ u, a }) => {
      const id = String(u._id);
      return {
        id,
        name: u.name,
        handle: u.handle,
        email: maskEmail(u.email),
        domain: u.email?.split('@')[1] ?? '',
        verified: Boolean(u.emailVerified),
        oauth: Boolean(u.providers?.length),
        role: u.role,
        banned: Boolean(u.banned),
        quarantinedAt: u.quarantinedAt ?? null,
        quarantineReason: u.quarantineReason ?? '',
        score: a.score,
        reasons: a.reasons,
        disposable: a.disposable,
        incidentName: a.incidentName,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt ?? null,
        content: { threads: threads.get(id) ?? 0, replies: replies.get(id) ?? 0, wins: wins.get(id) ?? 0, teamPosts: posts.get(id) ?? 0 },
        flags: flags.get(id) ?? 0,
        events: events.get(id) ?? 0,
        device: u.signupDeviceHash ? u.signupDeviceHash.slice(0, 10) : '',
        accountsOnDevice: u.signupDeviceHash ? (perDevice.get(u.signupDeviceHash) ?? 1) : 0,
      };
    }),
    scanned: users.length,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function countBy(model: any, field: string, ids: Types.ObjectId[]): Promise<Map<string, number>> {
  if (!ids.length) return new Map();
  const rows: { _id: Types.ObjectId; n: number }[] = await model.aggregate([{ $match: { [field]: { $in: ids } } }, { $group: { _id: `$${field}`, n: { $sum: 1 } } }]);
  return new Map(rows.map((r) => [String(r._id), r.n]));
}

// ---------- Account actions ----------

export type AccountAction = 'quarantine' | 'release' | 'revoke_sessions' | 'block_device';

/** A snapshot kept in the audit log, so evidence survives even if the student edits or deletes things later. */
async function evidenceSnapshot(id: string) {
  const u = await User.findById(id).select('name handle email emailVerified role createdAt lastLoginAt college bio about github linkedin riskScore riskReasons providers').lean();
  if (!u) return {};
  const oid = new Types.ObjectId(id);
  const [threads, replies, flags, events] = await Promise.all([
    Thread.find({ authorId: oid }).select('title slug createdAt').sort({ createdAt: -1 }).limit(20).lean(),
    Reply.find({ authorId: oid }).select('body createdAt').sort({ createdAt: -1 }).limit(20).lean(),
    ContentFlag.find({ userId: oid }).select('kind excerpt words createdAt').sort({ createdAt: -1 }).limit(20).lean(),
    SecurityEvent.find({ userId: oid }).select('type reason createdAt meta').sort({ createdAt: -1 }).limit(30).lean(),
  ]);
  return {
    profile: {
      name: u.name,
      handle: u.handle,
      email: maskEmail(u.email),
      emailDomain: u.email?.split('@')[1] ?? '',
      verified: Boolean(u.emailVerified),
      oauth: (u.providers ?? []).map((p) => p.provider),
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt ?? null,
      college: u.college,
      about: u.about,
      bio: u.bio,
      github: u.github,
      linkedin: u.linkedin,
      riskScore: u.riskScore ?? 0,
      riskReasons: u.riskReasons ?? [],
    },
    threads: threads.map((t) => ({ title: t.title, slug: t.slug, at: t.createdAt })),
    replies: replies.map((r) => ({ body: String(r.body ?? '').slice(0, 200), at: r.createdAt })),
    flags: flags.map((f) => ({ kind: f.kind, excerpt: f.excerpt, words: f.words, at: f.createdAt })),
    events: events.map((e) => ({ type: e.type, reason: e.reason, at: e.createdAt })),
  };
}

export async function accountAction(id: string, action: AccountAction, admin: SessionUser, opts: { reason: string; hideContent: boolean }) {
  if (id === admin.id && action !== 'revoke_sessions') throw forbidden('You can’t quarantine yourself.');
  const doc = await User.findById(id).select('handle role email banned quarantinedAt deletedAt isSample').lean();
  if (!doc || doc.deletedAt) throw notFound('That account');
  const now = new Date();

  if (action === 'block_device') {
    const withDevice = await User.findById(id).select('+signupDeviceHash').lean();
    if (!withDevice?.signupDeviceHash) throw forbidden('No device was recorded for this account (it signed up before device checks, with OAuth, or with a blocker).');
    const expiresAt = new Date(Date.now() + 30 * DAY);
    await SecurityBlock.updateOne(
      { kind: 'device', value: withDevice.signupDeviceHash },
      { $set: { label: `device ${withDevice.signupDeviceHash.slice(0, 10)} (from @${doc.handle})`, reason: opts.reason.slice(0, 300), createdBy: new Types.ObjectId(admin.id), createdByHandle: admin.handle, expiresAt } },
      { upsert: true }
    );
    invalidateBlockCache();
    await audit(admin, 'security.block', 'block', 'device', `Blocked the sign-up device of @${doc.handle} for 30 days${opts.reason ? `: ${opts.reason}` : ''}`);
    return { ok: true };
  }

  if (action === 'revoke_sessions') {
    await User.updateOne({ _id: id }, { $set: { sessionsRevokedAt: now } });
    await audit(admin, 'security.sessions.revoke', 'user', id, `Signed @${doc.handle} out everywhere${opts.reason ? `: ${opts.reason}` : ''}`);
    logSecurityEvent({ type: 'session.revoked', reason: 'admin', severity: 'info', userId: id, meta: { by: admin.handle } });
    return { ok: true };
  }

  if (action === 'quarantine') {
    if ((doc.role === 'admin' || isAdminEmail(doc.email)) && (await otherAdmins(id)) === 0) throw forbidden('This is the last admin.');
    const evidence = await evidenceSnapshot(id);
    await User.updateOne(
      { _id: id },
      { $set: { quarantinedAt: now, quarantineReason: opts.reason.slice(0, 300), banned: true, sessionsRevokedAt: now } }
    );
    const content = opts.hideContent ? await hideUserContent(id, admin) : null;
    await audit(admin, 'security.quarantine', 'user', id, `Quarantined @${doc.handle}${opts.reason ? `: ${opts.reason}` : ''}`, {
      evidence,
      hidContent: content,
      wasBanned: Boolean(doc.banned),
    });
    logSecurityEvent({ type: 'account.quarantined', reason: 'admin', severity: 'medium', userId: id, meta: { by: admin.handle, reason: opts.reason } });
    return { ok: true, content };
  }

  // release
  if (!doc.quarantinedAt) return { ok: true };
  const last = await AdminAction.findOne({ action: 'security.quarantine', targetId: id }).sort({ createdAt: -1 }).select('meta').lean();
  const wasBanned = Boolean((last?.meta as { wasBanned?: boolean } | undefined)?.wasBanned);
  await User.updateOne({ _id: id }, { $set: { quarantinedAt: null, quarantineReason: '', banned: wasBanned } });
  const content = opts.hideContent ? await restoreUserContent(id) : null;
  await audit(admin, 'security.release', 'user', id, `Released @${doc.handle} from quarantine${opts.reason ? `: ${opts.reason}` : ''}`, { restored: content });
  return { ok: true, content };
}

// ---------- Blocks ----------

export async function listBlocks() {
  const rows = await SecurityBlock.find({ expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 }).limit(500).lean();
  return {
    items: rows.map((b) => ({
      id: String(b._id),
      kind: b.kind,
      label: b.label,
      reason: b.reason,
      by: b.createdByHandle ?? '',
      createdAt: b.createdAt,
      expiresAt: b.expiresAt,
    })),
  };
}

function blockLabel(kind: SecurityBlockKind, raw: string): string {
  const v = raw.trim().toLowerCase();
  if (kind === 'email') return maskEmail(v);
  if (kind === 'ip') return `${ipPrefix(parseIp(v))} (one address)`;
  return v;
}

export async function createBlock(input: { kind: SecurityBlockKind; value: string; hours: number; reason: string }, admin: SessionUser) {
  const raw = input.value.trim();
  if (input.kind === 'ip' && !parseIp(raw)) throw forbidden('That isn’t an IP address.');
  if (input.kind === 'email' && !normalizeEmail(raw)) throw forbidden('That isn’t an email address.');
  if (input.kind === 'domain' && !/^@?[a-z0-9.-]+\.[a-z]{2,}$/i.test(raw)) throw forbidden('That isn’t a domain.');
  if (input.kind === 'domain' && ['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'icloud.com'].includes(raw.toLowerCase().replace(/^@/, ''))) {
    throw forbidden('Blocking a major email provider would lock out real students. Block single addresses instead.');
  }
  if (input.kind === 'user') {
    if (!/^[a-f0-9]{24}$/i.test(raw)) throw forbidden('Use the account id.');
    if (raw === admin.id) throw forbidden('You can’t block yourself.');
  }
  const value = blockValue(input.kind, input.kind === 'ip' ? parseIp(raw) : raw);
  let label = blockLabel(input.kind, raw);
  if (input.kind === 'user') label = `@${(await User.findById(raw).select('handle').lean())?.handle ?? raw}`;
  const expiresAt = new Date(Date.now() + input.hours * HOUR);
  await SecurityBlock.updateOne(
    { kind: input.kind, value },
    { $set: { label, reason: input.reason.slice(0, 300), createdBy: new Types.ObjectId(admin.id), createdByHandle: admin.handle, expiresAt } },
    { upsert: true }
  );
  invalidateBlockCache();
  await audit(admin, 'security.block', 'block', input.kind, `Blocked ${input.kind} ${label} for ${input.hours}h${input.reason ? `: ${input.reason}` : ''}`);
  return { ok: true };
}

export async function removeBlock(id: string, admin: SessionUser) {
  const doc = await SecurityBlock.findByIdAndDelete(id).lean();
  if (!doc) throw notFound('That block');
  invalidateBlockCache();
  await audit(admin, 'security.unblock', 'block', doc.kind, `Removed the block on ${doc.kind} ${doc.label}`);
  return { ok: true };
}

// Aggregated security alerts: at most one email per hour (shared across processes through the
// rate limiter), summarising what happened since the last one. Nothing personal in the email:
// counts, reason codes, masked addresses and IP prefixes only.
import { connectDb, SecurityEvent } from '@hackathonfinder/db';
import { normalizeAdminEmails } from '@/lib/adminAccess';
import { sendEmail, siteUrl } from '../email';
import { rateLimit } from '../rateLimit';

const HOUR = 60 * 60_000;

function recipients(): string[] {
  const explicit = (process.env.SECURITY_ALERT_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return explicit.length ? explicit : normalizeAdminEmails(process.env.ADMIN_EMAILS);
}

function threshold(): number {
  return Math.max(1, Number(process.env.SECURITY_ALERT_THRESHOLD) || 20);
}

// Cheap in-process guard so a burst of events doesn't query the database for every one.
const g = globalThis as typeof globalThis & { __hfAlertCheck?: number };

export async function maybeSendSecurityAlert(): Promise<boolean> {
  if (process.env.SECURITY_ALERTS === 'off') return false;
  if (g.__hfAlertCheck && Date.now() - g.__hfAlertCheck < 60_000) return false;
  g.__hfAlertCheck = Date.now();
  await connectDb();
  const since = new Date(Date.now() - HOUR);
  const filter: Record<string, unknown> = { createdAt: { $gte: since }, severity: { $in: ['medium', 'high'] } };
  const [total, high] = await Promise.all([SecurityEvent.countDocuments(filter), SecurityEvent.countDocuments({ ...filter, severity: 'high' })]);
  if (total < threshold() && high === 0) return false;
  // Shared across all processes: one alert email per hour, whatever happens.
  if (!(await rateLimit('security-alert-email', 1, HOUR))) return false;

  const byReason = await SecurityEvent.aggregate<{ _id: { type: string; reason: string }; n: number }>([
    { $match: filter },
    { $group: { _id: { type: '$type', reason: '$reason' }, n: { $sum: 1 } } },
    { $sort: { n: -1 } },
    { $limit: 15 },
  ]);
  const topNetworks = await SecurityEvent.aggregate<{ _id: string; n: number }>([
    { $match: { ...filter, ipPrefix: { $exists: true } } },
    { $group: { _id: '$ipPrefix', n: { $sum: 1 } } },
    { $sort: { n: -1 } },
    { $limit: 5 },
  ]);
  const lines = [
    `HackathonFinder recorded ${total} security events in the last hour (${high} high severity).`,
    '',
    'By type and reason:',
    ...byReason.map((r) => `  ${r.n} × ${r._id.type} / ${r._id.reason}`),
    '',
    ...(topNetworks.length ? ['Most active networks:', ...topNetworks.map((t) => `  ${t.n} × ${t._id}`), ''] : []),
    'Open the Security page to investigate, block or quarantine. You will get at most one of these emails an hour.',
  ];
  const to = recipients();
  await Promise.all(
    to.map((address) =>
      sendEmail({
        to: address,
        channel: 'transactional',
        subject: `[HackathonFinder] Security alert: ${total} events in the last hour`,
        text: lines.join('\n'),
        action: { label: 'Open the Security page', url: `${siteUrl()}/admin/security` },
      })
    )
  );
  return true;
}

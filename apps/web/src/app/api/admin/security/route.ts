import { z } from 'zod';
import { readQuery } from '@/server/api';
import { adminRoute } from '@/server/admin';
import { listBlocks, listPending, listSecurityEvents, listSuspiciousAccounts, securityOverview, SUSPICIOUS_SCORE } from '@/server/security/adminSecurity';

const Query = z.object({
  view: z.enum(['overview', 'events', 'pending', 'suspicious', 'blocks']).default('overview'),
  type: z.string().trim().max(60).regex(/^[a-z0-9._-]*$/i).default(''),
  reason: z.string().trim().max(60).regex(/^[a-z0-9._-]*$/i).default(''),
  severity: z.enum(['', 'info', 'low', 'medium', 'high']).default(''),
  q: z.string().trim().max(254).default(''),
  userId: z.string().trim().regex(/^([a-f0-9]{24})?$/i).default(''),
  days: z.coerce.number().int().min(1).max(365).default(90),
  minScore: z.coerce.number().int().min(0).max(100).default(SUSPICIOUS_SCORE),
  quarantined: z.enum(['0', '1']).default('0'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/** The Security page: overview numbers, the event log, pending sign-ups, suspicious accounts and active blocks. */
export const GET = adminRoute(async ({ req }) => {
  const q = readQuery(req, Query);
  switch (q.view) {
    case 'events':
      return listSecurityEvents({ type: q.type, reason: q.reason, severity: q.severity, q: q.q, userId: q.userId, page: q.page, limit: q.limit });
    case 'pending':
      return listPending(q.page, q.limit);
    case 'suspicious':
      return listSuspiciousAccounts({ days: q.days, minScore: q.minScore, includeQuarantined: q.quarantined === '1' });
    case 'blocks':
      return listBlocks();
    default:
      return securityOverview((name) => req.headers.get(name));
  }
});

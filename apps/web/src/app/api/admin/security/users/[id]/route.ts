import { z } from 'zod';
import { readBody } from '@/server/api';
import { adminRoute, idParam } from '@/server/admin';
import { accountAction } from '@/server/security/adminSecurity';

const Body = z
  .object({
    action: z.enum(['quarantine', 'release', 'revoke_sessions', 'block_device']),
    reason: z.string().trim().max(300).default(''),
    /** Quarantine: also hide what they posted. Release: put it back. */
    hideContent: z.boolean().default(false),
  })
  .strict();

/**
 * Quarantine (suspend, sign out everywhere, keep an evidence snapshot), release, or just revoke
 * every session. Nothing is deleted.
 */
export const POST = adminRoute<{ id: string }>(async ({ req, params, user }) => {
  const body = await readBody(req, Body);
  return accountAction(idParam(params.id, 'That account'), body.action, user, { reason: body.reason, hideContent: body.hideContent });
});

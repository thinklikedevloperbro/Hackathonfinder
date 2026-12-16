import { z } from 'zod';
import { readBody } from '@/server/api';
import { adminRoute } from '@/server/admin';
import { createBlock } from '@/server/security/adminSecurity';

const Body = z
  .object({
    kind: z.enum(['ip', 'email', 'domain', 'user']),
    value: z.string().trim().min(3).max(254),
    /** 1 hour to 90 days. */
    hours: z.coerce.number().int().min(1).max(90 * 24),
    reason: z.string().trim().max(300).default(''),
  })
  .strict();

/** Temporarily blocks an IP, email, email domain or account from signing up, signing in and posting. */
export const POST = adminRoute(async ({ req, user }) => createBlock(await readBody(req, Body), user));

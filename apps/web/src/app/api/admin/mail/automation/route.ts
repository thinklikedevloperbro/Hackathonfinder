import { z } from 'zod';
import { badRequest, readBody } from '@/server/api';
import { adminRoute } from '@/server/admin';
import {
  automationSummary,
  enrollExistingUsers,
  processDueSequenceMails,
  restartAutomationForAdmin,
  resumePausedEnrollments,
  sendAutomationTest,
  setAutomationEnabled,
} from '@/server/mailAutomation';
import { MAIL_SEQUENCE } from '@/lib/mailSequence';

export const GET = adminRoute(async () => automationSummary());

const PatchBody = z.object({ enabled: z.boolean() }).strict();

/** Turns the login-triggered sequence on or off for everyone. */
export const PATCH = adminRoute(
  async ({ req, user }) => {
    const { enabled } = await readBody(req, PatchBody);
    await setAutomationEnabled(enabled, user);
    return automationSummary();
  },
  { limit: 10, windowMs: 60_000 }
);

const PostBody = z
  .object({
    action: z.enum(['test', 'run', 'restart', 'resume', 'backfill']),
    step: z.number().int().min(0).max(MAIL_SEQUENCE.length - 1).optional(),
  })
  .strict();

/** Test one step, process anything due right now, or restart the admin's own sequence. */
export const POST = adminRoute(
  async ({ req, user }) => {
    const body = await readBody(req, PostBody);
    if (body.action === 'test') {
      if (body.step === undefined) throw badRequest('Pick a step to test.');
      const result = await sendAutomationTest(user, body.step);
      if (!result.sent) throw badRequest(result.error ?? 'Could not send the test email.');
      return { ...result, summary: await automationSummary() };
    }
    if (body.action === 'run') {
      return { ...(await processDueSequenceMails()), summary: await automationSummary() };
    }
    if (body.action === 'resume') {
      return { resumed: await resumePausedEnrollments(user), summary: await automationSummary() };
    }
    if (body.action === 'backfill') {
      return { ...(await enrollExistingUsers(user)), summary: await automationSummary() };
    }
    const status = await restartAutomationForAdmin(user);
    return { status, summary: await automationSummary() };
  },
  { limit: 10, windowMs: 60_000 }
);

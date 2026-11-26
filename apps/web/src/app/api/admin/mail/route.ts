import { z } from 'zod';
import { badRequest, objectId, readBody } from '@/server/api';
import { adminRoute } from '@/server/admin';
import { mailConfigured, smtpConfigured } from '@/server/email';
import { mailableCount, sendAdminMail } from '@/server/adminMail';
import { isMailTemplateId, MAIL_TEMPLATES } from '@/lib/mailTemplates';

const Body = z
  .object({
    recipients: z.object({
      mode: z.enum(['all', 'ids', 'self']),
      ids: z.array(objectId).max(5000).optional(),
    }),
    template: z.union([z.literal('custom'), z.string().refine(isMailTemplateId, 'Pick one of the templates.')]),
    subject: z.string().trim().min(1).max(120).optional(),
    message: z.string().trim().min(1).max(5000).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.recipients.mode === 'ids' && !value.recipients.ids?.length) {
      ctx.addIssue({ code: 'custom', path: ['recipients', 'ids'], message: 'Pick at least one person.' });
    }
    if (value.template === 'custom') {
      if (!value.subject) ctx.addIssue({ code: 'custom', path: ['subject'], message: 'Add a subject.' });
      if (!value.message) ctx.addIssue({ code: 'custom', path: ['message'], message: 'Write the email.' });
    }
  });

/** Templates, transport status and recipient count for the admin Mail page. */
export const GET = adminRoute(async () => ({
  configured: mailConfigured(),
  smtp: smtpConfigured(),
  templates: MAIL_TEMPLATES.map(({ id, label, description }) => ({ id, label, description })),
  mailable: await mailableCount(),
}));

/** Sends the chosen email to all users, to picked users, or a test mail to the admin. */
export const POST = adminRoute(
  async ({ req, user }) => {
    const body = await readBody(req, Body);
    if (!mailConfigured()) throw badRequest('Set SMTP_USER and SMTP_PASS (or RESEND_API_KEY) before sending mail.');
    const result = await sendAdminMail(
      {
        recipients: body.recipients,
        templateId: body.template as 'custom' | (typeof MAIL_TEMPLATES)[number]['id'],
        subject: body.subject,
        message: body.message,
      },
      user
    );
    if (!result.total) throw badRequest('No one to send to. Check the recipients.');
    return result;
  },
  { limit: 3, windowMs: 60_000 }
);

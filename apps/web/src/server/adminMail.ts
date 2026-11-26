import 'server-only';
import { Types, User } from '@hackathonfinder/db';
import { audit } from './admin';
import type { SessionUser } from './auth';
import { sendEmail, siteUrl } from './email';
import { personalize, templateById, type MailTemplateId } from '@/lib/mailTemplates';

/** A bounded batch keeps one click from running for hours on a large site. */
const MAX_RECIPIENTS = 5_000;
const CONCURRENCY = 3;

export interface MailRecipients {
  mode: 'all' | 'ids' | 'self';
  ids?: string[];
}

export interface AdminMailInput {
  recipients: MailRecipients;
  templateId: MailTemplateId | 'custom';
  subject?: string;
  message?: string;
}

export interface AdminMailResult {
  total: number;
  sent: number;
  failed: { email: string; error: string }[];
  capped: boolean;
}

type Recipient = { name?: string | null; handle?: string | null; email?: string | null };

/** Real, non-deleted, non-banned accounts with an address. Samples never get mail. */
const MAILABLE = { deletedAt: null, isSample: { $ne: true }, banned: { $ne: true }, email: { $exists: true, $ne: '' } };

/** How many real accounts can receive mail, for the admin page header. */
export function mailableCount(): Promise<number> {
  return User.countDocuments(MAILABLE);
}

async function recipientsFor(input: MailRecipients, admin: Pick<SessionUser, 'id'>): Promise<{ users: Recipient[]; capped: boolean }> {
  if (input.mode === 'self') {
    const user = await User.findOne({ _id: new Types.ObjectId(admin.id), ...MAILABLE }).select('name handle email').lean();
    return { users: user ? [user] : [], capped: false };
  }
  const query =
    input.mode === 'ids'
      ? User.find({ ...MAILABLE, _id: { $in: (input.ids ?? []).map((id) => new Types.ObjectId(id)) } })
      : User.find(MAILABLE);
  const users = await query.select('name handle email').sort({ _id: 1 }).limit(MAX_RECIPIENTS + 1).lean();
  return { users: users.slice(0, MAX_RECIPIENTS) as Recipient[], capped: users.length > MAX_RECIPIENTS };
}

async function mapLimited<T>(items: T[], limit: number, work: (item: T) => Promise<boolean>): Promise<{ sent: number; failed: number[] }> {
  let sent = 0;
  const failed: number[] = [];
  let cursor = 0;
  const worker = async () => {
    while (cursor < items.length) {
      const index = cursor++;
      const ok = await work(items[index]);
      if (ok) sent++;
      else failed.push(index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return { sent, failed };
}

/** Composes and actually sends the admin's emails, then records the batch in the audit log. */
export async function sendAdminMail(input: AdminMailInput, admin: Pick<SessionUser, 'id' | 'handle'>): Promise<AdminMailResult> {
  const { users, capped } = await recipientsFor(input.recipients, admin);
  const template = input.templateId === 'custom' ? undefined : templateById(input.templateId);
  const subject = template?.subject ?? input.subject ?? '';
  const message = template?.text ?? input.message ?? '';
  const action = template?.action ? { label: template.action.label, url: `${siteUrl()}${template.action.path}` } : undefined;

  const { sent, failed } = await mapLimited(users, CONCURRENCY, (user) =>
    sendEmail({ to: user.email!, subject: personalize(subject, user), text: personalize(message, user), action })
  );

  const result: AdminMailResult = {
    total: users.length,
    sent,
    failed: failed.map((i) => ({ email: users[i].email ?? '', error: 'Delivery failed. Check the address and try again.' })),
    capped,
  };
  await audit(admin, 'mail.send', 'mail', undefined, `Sent ${sent} of ${users.length} emails (${template?.label ?? 'custom'})`, {
    mode: input.recipients.mode,
    template: input.templateId,
    sent,
    failed: failed.length,
  });
  return result;
}

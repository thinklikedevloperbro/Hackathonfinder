import 'server-only';
import crypto from 'node:crypto';
import { AdminAction, connectDb, MailAutomation, MailEnrollment, Types, User, type IMailEnrollment } from '@hackathonfinder/db';
import { cityName, themeName } from '@hackathonfinder/shared';
import { deadlineLabel, formatDateRange, formatPrizeShort } from '@/lib/format';
import { MAIL_SEQUENCE, MAIL_SEQUENCE_LENGTH, MAIL_SEND_HOUR_IST, scheduledAtForStep } from '@/lib/mailSequence';
import { personalize } from '@/lib/mailTemplates';
import type { HackathonView } from '@/lib/hackathons';
import type { SessionUser } from './auth';
import { pickForSubscriber } from './digest';
import { mailConfigured, sendEmail, siteUrl } from './email';
import { getHackathons } from './hackathons';

const AUTOMATION_KEY = 'onboarding';
const RETRY_MS = 6 * 60 * 60 * 1000;
const LEASE_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const MAX_PER_RUN = 200;

type MailUser = {
  _id: Types.ObjectId;
  email?: string | null;
  name: string;
  handle: string;
  city?: string;
  followedCities?: string[];
};

type EnrollmentLike = Pick<IMailEnrollment, '_id' | 'email' | 'stopToken' | 'step' | 'attempts' | 'startedAt'>;

type AdminActor = Pick<SessionUser, 'id' | 'handle'>;

export interface AutomationStats {
  enrolled: number;
  active: number;
  paused: number;
  completed: number;
  stopped: number;
  due: number;
  unenrolled: number;
  nextSendAt: string | null;
}

export interface AutomationSummary {
  enabled: boolean;
  configured: boolean;
  sequenceLength: number;
  sendHourIST: number;
  stats: AutomationStats;
  steps: {
    index: number;
    id: string;
    dayOffset: number;
    kind: string;
    subject: string;
    action: string | null;
  }[];
}

export interface SequenceRunResult {
  processed: number;
  sent: number;
  failed: number;
  stopped: number;
  skipped?: 'disabled' | 'no_due';
}

/** The single onboarding configuration row, created with automation on the first time it is read. */
export async function getAutomationConfig() {
  await connectDb();
  const doc = await MailAutomation.findOneAndUpdate(
    { key: AUTOMATION_KEY },
    { $setOnInsert: { key: AUTOMATION_KEY, enabled: true } },
    { upsert: true, returnDocument: 'after' }
  ).lean();
  if (!doc) throw new Error('Could not load the mail automation settings.');
  return doc;
}

export async function automationStats(now = new Date()): Promise<AutomationStats> {
  await connectDb();
  const active = { status: 'active' } as const;
  const enrolledIds = await MailEnrollment.distinct('userId');
  const [enrolled, activeCount, paused, completed, stopped, due, unenrolled, next] = await Promise.all([
    MailEnrollment.countDocuments({}),
    MailEnrollment.countDocuments(active),
    MailEnrollment.countDocuments({ status: 'paused' }),
    MailEnrollment.countDocuments({ status: 'completed' }),
    MailEnrollment.countDocuments({ status: 'stopped' }),
    MailEnrollment.countDocuments({ ...active, nextSendAt: { $ne: null, $lte: now } }),
    User.countDocuments({
      deletedAt: null,
      banned: { $ne: true },
      isSample: { $ne: true },
      email: { $type: 'string', $ne: '' },
      _id: { $nin: enrolledIds },
    }),
    MailEnrollment.findOne({ ...active, nextSendAt: { $ne: null } }).sort({ nextSendAt: 1 }).select('nextSendAt').lean(),
  ]);
  return {
    enrolled,
    active: activeCount,
    paused,
    completed,
    stopped,
    due,
    unenrolled,
    nextSendAt: next?.nextSendAt ? new Date(next.nextSendAt).toISOString() : null,
  };
}

export async function automationSummary(): Promise<AutomationSummary> {
  const [config, stats] = await Promise.all([getAutomationConfig(), automationStats()]);
  return {
    enabled: config.enabled,
    configured: mailConfigured(),
    sequenceLength: MAIL_SEQUENCE_LENGTH,
    sendHourIST: MAIL_SEND_HOUR_IST,
    stats,
    steps: MAIL_SEQUENCE.map((step, index) => ({
      index,
      id: step.id,
      dayOffset: step.dayOffset,
      kind: step.kind,
      subject: step.subject,
      action: step.action?.label ?? null,
    })),
  };
}

export async function setAutomationEnabled(enabled: boolean, admin: AdminActor): Promise<void> {
  await connectDb();
  await MailAutomation.findOneAndUpdate(
    { key: AUTOMATION_KEY },
    { $set: { enabled, updatedBy: new Types.ObjectId(admin.id) } },
    { upsert: true, returnDocument: 'after' }
  );
  await logAdminAction(admin, 'mail.automation.toggle', enabled ? 'Turned onboarding mail on.' : 'Turned onboarding mail off.', { enabled });
}

/**
 * Called after a successful sign-in. The first login creates the enrollment and
 * sends the welcome mail straight away; later logins leave the schedule alone.
 */
export async function enrollOnSignIn(userId: string): Promise<'enrolled' | 'already' | 'disabled' | 'skipped'> {
  await connectDb();
  const config = await getAutomationConfig();
  if (!config.enabled) return 'disabled';

  const id = new Types.ObjectId(userId);
  const user = await User.findOne({
    _id: id,
    deletedAt: null,
    banned: { $ne: true },
    isSample: { $ne: true },
    email: { $exists: true, $ne: '' },
  })
    .select('_id email name handle city followedCities')
    .lean<MailUser>();
  if (!user?.email) return 'skipped';

  const existing = await MailEnrollment.findOne({ userId: id }).select('email status').lean();
  if (existing) {
    // Keep a changed address in step with the account, unless the person opted out.
    if (existing.email !== user.email && existing.status !== 'stopped') {
      await MailEnrollment.updateOne({ userId: id }, { $set: { email: user.email } });
    }
    return 'already';
  }

  const now = new Date();
  let enrollment;
  try {
    enrollment = await MailEnrollment.create({
      userId: id,
      email: user.email,
      stopToken: crypto.randomBytes(24).toString('base64url'),
      status: 'active',
      step: 0,
      attempts: 0,
      startedAt: now,
      nextSendAt: now,
    });
  } catch {
    // A second simultaneous sign-in may have created the row first.
    return 'already';
  }

  const items = await loadPicks(now);
  await deliverStep(enrollment, user, now, items);
  return 'enrolled';
}

/** Sends every active enrollment whose next step is due. Safe to call repeatedly. */
export async function processDueSequenceMails(now = new Date(), limit = MAX_PER_RUN): Promise<SequenceRunResult> {
  const config = await getAutomationConfig();
  if (!config.enabled) return { processed: 0, sent: 0, failed: 0, stopped: 0, skipped: 'disabled' };

  const due = await MailEnrollment.find({ status: 'active', nextSendAt: { $ne: null, $lte: now } })
    .sort({ nextSendAt: 1 })
    .limit(limit);
  if (!due.length) return { processed: 0, sent: 0, failed: 0, stopped: 0, skipped: 'no_due' };

  const items = await loadPicks(now);
  const outcomes: ('sent' | 'failed' | 'stopped' | 'skipped')[] = [];
  // Five at a time: enough to keep the mail server busy without opening hundreds
  // of SMTP connections at once.
  for (let i = 0; i < due.length; i += 5) {
    const chunk = await Promise.all(due.slice(i, i + 5).map((candidate) => processOne(candidate._id, items, now)));
    outcomes.push(...chunk);
  }
  const count = (outcome: (typeof outcomes)[number]) => outcomes.filter((o) => o === outcome).length;
  return { processed: outcomes.length - count('skipped'), sent: count('sent'), failed: count('failed'), stopped: count('stopped') };
}

async function processOne(
  id: Types.ObjectId,
  items: HackathonView[],
  now: Date
): Promise<'sent' | 'failed' | 'stopped' | 'skipped'> {
  // Claim the row by pushing its next attempt out of the way. If another job
  // (cron plus an admin "run now") got here first, this update matches nothing.
  const enrollment = await MailEnrollment.findOneAndUpdate(
    { _id: id, status: 'active', nextSendAt: { $ne: null, $lte: now } },
    { $set: { nextSendAt: new Date(now.getTime() + LEASE_MS) } },
    { returnDocument: 'after' }
  );
  if (!enrollment) return 'skipped';

  const user = await User.findOne({
    _id: enrollment.userId,
    deletedAt: null,
    banned: { $ne: true },
    isSample: { $ne: true },
    email: { $exists: true, $ne: '' },
  })
    .select('_id email name handle city followedCities')
    .lean<MailUser>();
  if (!user?.email) {
    await MailEnrollment.updateOne(
      { _id: enrollment._id },
      { $set: { status: 'stopped', nextSendAt: null, lastError: 'Account is no longer mailable.' } }
    );
    return 'stopped';
  }
  if (user.email !== enrollment.email) {
    enrollment.email = user.email;
    await MailEnrollment.updateOne({ _id: enrollment._id }, { $set: { email: user.email } });
  }
  try {
    return (await deliverStep(enrollment, user, now, items)) ? 'sent' : 'failed';
  } catch (err) {
    console.error('[mail] Could not send an onboarding step:', err);
    await MailEnrollment.updateOne(
      { _id: enrollment._id },
      { $set: { nextSendAt: new Date(now.getTime() + RETRY_MS), lastError: 'Delivery failed unexpectedly. It will try again.' } }
    );
    return 'failed';
  }
}

/** Sends one sequence step to the signed-in admin, for checking layout and delivery. */
export async function sendAutomationTest(
  admin: AdminActor,
  stepIndex: number
): Promise<{ sent: boolean; to: string | null; error?: string }> {
  await connectDb();
  const user = await User.findById(admin.id).select('_id email name handle city followedCities').lean<MailUser>();
  if (!user?.email) return { sent: false, to: null, error: 'Your admin account has no email address.' };

  const rendered = renderStep(stepIndex, user, await loadPicks(new Date()), new Date());
  if (!rendered) return { sent: false, to: user.email, error: 'Pick a step to test.' };

  const step = MAIL_SEQUENCE[stepIndex];
  const ok = await sendEmail({
    to: user.email,
    channel: 'transactional',
    subject: `[Test] ${rendered.subject}`,
    text: `${rendered.text}\n\nThis is a test from the admin Mail page. No account was changed.`,
    action: rendered.action,
  });
  await logAdminAction(admin, 'mail.automation.test', `Sent test step “${step.id}” to ${user.email}.`, { step: step.id });
  return {
    sent: ok,
    to: user.email,
    error: ok ? undefined : 'The mail transport rejected the message. Check SMTP settings.',
  };
}

/** Deletes the admin's own enrollment and starts again, so the whole flow can be tested. */
export async function restartAutomationForAdmin(admin: AdminActor): Promise<'enrolled' | 'already' | 'disabled' | 'skipped'> {
  await connectDb();
  await MailEnrollment.deleteOne({ userId: new Types.ObjectId(admin.id) });
  await logAdminAction(admin, 'mail.automation.restart', 'Restarted onboarding mail for their own account.', {});
  return enrollOnSignIn(admin.id);
}

/** Gives every paused enrollment another chance after mail settings have been fixed. */
export async function resumePausedEnrollments(admin: AdminActor): Promise<number> {
  await connectDb();
  const result = await MailEnrollment.updateMany(
    { status: 'paused' },
    { $set: { status: 'active', attempts: 0, nextSendAt: new Date(), lastError: '' } }
  );
  await logAdminAction(admin, 'mail.automation.resume', `Resumed ${result.modifiedCount} paused enrollment(s).`, {
    resumed: result.modifiedCount,
  });
  return result.modifiedCount;
}

/**
 * Queues existing accounts that have never signed in since automation launched.
 * Nothing is sent here: the next cron run (or the admin's "Run due now") sends the
 * welcome step, so a big backfill cannot hold the request open.
 */
export async function enrollExistingUsers(admin: AdminActor, limit = 200): Promise<{ enrolled: number; remaining: number }> {
  await connectDb();
  const enrolledIds = await MailEnrollment.distinct('userId');
  const users = await User.find({
    deletedAt: null,
    banned: { $ne: true },
    isSample: { $ne: true },
    email: { $type: 'string', $ne: '' },
    _id: { $nin: enrolledIds },
  })
    .select('_id email')
    .limit(limit)
    .lean();
  if (!users.length) return { enrolled: 0, remaining: 0 };

  const now = new Date();
  const result = await MailEnrollment.bulkWrite(
    users.map((user) => ({
      updateOne: {
        filter: { userId: user._id },
        update: {
          $setOnInsert: {
            userId: user._id,
            email: user.email,
            stopToken: crypto.randomBytes(24).toString('base64url'),
            status: 'active',
            step: 0,
            attempts: 0,
            startedAt: now,
            nextSendAt: now,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false }
  );
  await logAdminAction(admin, 'mail.automation.backfill', `Queued onboarding mail for ${result.upsertedCount} existing account(s).`, {
    enrolled: result.upsertedCount,
  });
  return { enrolled: result.upsertedCount, remaining: (await automationStats()).unenrolled };
}

async function loadPicks(now: Date): Promise<HackathonView[]> {
  try {
    return (await getHackathons(now)).items;
  } catch (err) {
    console.error('[mail] Could not load hackathons for the onboarding mail:', err);
    return [];
  }
}

/** Sends the step at `enrollment.step`, then moves the schedule forward. */
async function deliverStep(enrollment: EnrollmentLike, user: MailUser, now: Date, items: HackathonView[]): Promise<boolean> {
  const rendered = renderStep(enrollment.step, user, items, now, enrollment.stopToken);
  if (!rendered) {
    await MailEnrollment.updateOne(
      { _id: enrollment._id },
      { $set: { status: 'completed', nextSendAt: null, completedAt: now, lastError: '' } }
    );
    return false;
  }

  const ok = await sendEmail({
    to: enrollment.email,
    channel: 'transactional',
    subject: rendered.subject,
    text: rendered.text,
    action: rendered.action,
  });

  if (ok) {
    const next = enrollment.step + 1;
    if (next >= MAIL_SEQUENCE_LENGTH) {
      await MailEnrollment.updateOne(
        { _id: enrollment._id },
        { $set: { status: 'completed', step: next, attempts: 0, lastSentAt: now, nextSendAt: null, completedAt: now, lastError: '' } }
      );
    } else {
      await MailEnrollment.updateOne(
        { _id: enrollment._id },
        {
          $set: {
            step: next,
            attempts: 0,
            lastSentAt: now,
            nextSendAt: scheduledAtForStep(next, enrollment.startedAt),
            lastError: '',
          },
        }
      );
    }
    return true;
  }

  const attempts = enrollment.attempts + 1;
  const paused = attempts >= MAX_ATTEMPTS;
  await MailEnrollment.updateOne(
    { _id: enrollment._id },
    {
      $set: paused
        ? {
            status: 'paused',
            attempts,
            nextSendAt: null,
            lastError: 'Delivery failed three times. Fix mail settings and restart the automation.',
          }
        : {
            attempts,
            nextSendAt: new Date(now.getTime() + RETRY_MS),
            lastError: 'Delivery failed. It will try again.',
          },
    }
  );
  return false;
}

function renderStep(
  index: number,
  user: Pick<MailUser, 'name' | 'handle' | 'city' | 'followedCities'>,
  items: HackathonView[],
  now: Date,
  stopToken?: string
): { subject: string; text: string; action?: { label: string; url: string } } | null {
  const step = MAIL_SEQUENCE[index];
  if (!step) return null;
  let text = personalize(step.text, user);
  text = fillHackathons(text, user, items, now);
  if (stopToken) text += stopLine(stopToken);
  return {
    subject: personalize(step.subject, user),
    text,
    action: step.action ? { label: step.action.label, url: `${siteUrl()}${step.action.path}` } : undefined,
  };
}

function fillHackathons(
  text: string,
  user: Pick<MailUser, 'city' | 'followedCities'>,
  items: HackathonView[],
  now: Date
): string {
  if (!text.includes('{{hackathons}}')) return text;
  const cities = user.followedCities?.length ? user.followedCities : user.city ? [user.city] : [];
  const picks = pickForSubscriber(items, { cities, themes: [] }, now).slice(0, 3);
  const block = picks.length
    ? picks.map(hackathonLine).join('\n\n')
    : `No open events matched your cities today. Open the full list to see everything that is live: ${siteUrl()}/hackathons`;
  return text.split('{{hackathons}}').join(block);
}

function hackathonLine(h: HackathonView): string {
  const where = h.mode === 'online' ? 'Online' : `${cityName(h.city, h.cityName)} · ${h.mode}`;
  const themes = h.themes.slice(0, 2).map(themeName).join(', ');
  const prize = h.prizePool > 0 ? ` · ${formatPrizeShort(h.prizePool, h.prizeCurrency)}` : '';
  return `${h.title}\n${where} · ${formatDateRange(h.startDate, h.endDate)}${prize}${themes ? ` · ${themes}` : ''}\n${deadlineLabel(h.daysToDeadline)} → ${siteUrl()}/hackathons/${h.slug}`;
}

function stopLine(token: string): string {
  return `\n\n—\nYou’re getting this because you signed in to HackathonFinder. To stop these onboarding emails: ${siteUrl()}/api/mail/stop?token=${token}`;
}

async function logAdminAction(admin: AdminActor, action: string, summary: string, meta: Record<string, unknown>): Promise<void> {
  try {
    await AdminAction.create({
      adminId: new Types.ObjectId(admin.id),
      adminHandle: admin.handle,
      action,
      targetType: 'mail',
      targetId: AUTOMATION_KEY,
      summary,
      meta,
    });
  } catch (err) {
    console.error('[mail] Could not write the automation audit log:', err);
  }
}

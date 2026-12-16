import 'server-only';
import type { Types } from '@hackathonfinder/db';
import { sendEmail, siteUrl } from './email';
import { createToken } from './tokens';
import { personalize } from '@/lib/mailTemplates';

const DAY = 24 * 60 * 60 * 1000;

export async function sendVerificationEmail(user: { _id: Types.ObjectId; email?: string; name: string }) {
  if (!user.email) return;
  const token = await createToken('verify-email', user._id, 3 * DAY);
  await sendEmail({
    to: user.email,
    subject: 'Confirm your email for HackathonFinder',
    text: `${personalize('Hi {{name}}', user)},\n\nConfirm your email so we can send you deadline reminders and team requests. The link works for 3 days.`,
    action: { label: 'Confirm my email', url: `${siteUrl()}/api/auth/verify?token=${token}` },
  });
}

export async function sendPasswordResetEmail(user: { _id: Types.ObjectId; email?: string; name: string }, next?: string | null) {
  if (!user.email) return;
  const token = await createToken('reset-password', user._id, 60 * 60 * 1000);
  // "next" is sanitised by the caller, so an emailed reset link can't redirect off-site.
  const url = `${siteUrl()}/reset-password?token=${token}${next ? `&next=${encodeURIComponent(next)}` : ''}`;
  await sendEmail({
    to: user.email,
    subject: 'Reset your HackathonFinder password',
    text: `${personalize('Hi {{name}}', user)},\n\nSomeone (hopefully you) asked to reset your password. The link works for 1 hour. If it wasn’t you, ignore this email and your password stays the same.`,
    action: { label: 'Choose a new password', url },
  });
}

import { z } from 'zod';
import { CITIES } from '@hackathonfinder/shared';
import {
  Activity,
  AuthToken,
  DigestSubscriber,
  Invite,
  Notification,
  notify,
  SavedEvent,
  TeamPost,
  TeamRequest,
  User,
} from '@hackathonfinder/db';
import { SKILLS } from '@/data/skills';
import { ApiError, badRequest, notFound, readBody, route } from '@/server/api';
import { loadMe } from '@/server/me';
import { assertRespectful } from '@/server/moderation';
import { hit } from '@/server/rateLimit';
import { isReservedHandle } from '@/server/users';
import { cleanText, isSafeHttpUrl, nameProblem } from '@/lib/security/input';

const CITY_SLUGS = CITIES.map((c) => c.slug);
/** A profile link on one site only (no javascript:, data:, credentials or look-alike hosts). */
const profileUrl = (hosts: string[], label: string) =>
  z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === '' || isSafeHttpUrl(v, { hosts }), `Use a full ${label} link starting with https://`);
/** One-line text: invisible characters removed and spaces collapsed before it's checked and saved. */
const line = (max: number) =>
  z
    .string()
    .max(max * 2)
    .transform((v) => cleanText(v))
    .refine((v) => v.length <= max, `Use at most ${max} characters.`);

const Patch = z.object({
  name: z
    .string()
    .max(200)
    .transform((v) => cleanText(v))
    .superRefine((v, ctx) => {
      const problem = nameProblem(v);
      if (problem) ctx.addIssue({ code: 'custom', message: problem });
    })
    .optional(),
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{0,28}[a-z0-9])?$/, 'Use 2–30 letters, numbers or dashes.')
    .optional(),
  about: line(80).optional(),
  college: line(120).optional(),
  city: z
    .string()
    .trim()
    .refine((v) => v === '' || CITY_SLUGS.includes(v), 'Pick a city from the list.')
    .optional(),
  /** Skills from the list; anything else is dropped. */
  skills: z
    .array(z.string().trim().max(40))
    .max(24)
    .transform((list) => [...new Set(list.filter((s) => SKILLS.includes(s)))].slice(0, 12))
    .optional(),
  bio: z
    .string()
    .max(600)
    .transform((v) => cleanText(v, { multiline: true }))
    .refine((v) => v.length <= 280, 'Use at most 280 characters.')
    .optional(),
  github: profileUrl(['github.com'], 'GitHub').optional(),
  linkedin: profileUrl(['linkedin.com'], 'LinkedIn').optional(),
  lookingForTeam: z.boolean().optional(),
  // The photo is changed through /api/me/avatar (upload or remove), never set to an outside link.
  onboarded: z.boolean().optional(),
  /** Email preferences; send only the ones that change. */
  prefs: z
    .object({ reminders: z.boolean(), digest: z.boolean(), teamEmails: z.boolean() })
    .partial()
    .strict()
    .optional(),
});

/** The signed-in student's account, or { user: null } when signed out. */
export const GET = route(async ({ user }) => ({ user: user ? await loadMe(user.id) : null }), { auth: 'optional' });

/** Updates profile fields. Changing the handle checks it's free; the text has to be respectful. */
export const PATCH = route(
  async ({ req, user, ip }) => {
    const { prefs, ...body } = await readBody(req, Patch);
    await assertRespectful(
      { userId: user!.id, kind: 'profile', ip, strict: true },
      body.name,
      body.handle,
      body.about,
      body.college,
      body.bio,
      body.skills,
      body.github,
      body.linkedin
    );
    const before = await User.findOne({ _id: user!.id, deletedAt: null }).select('onboarded handle').lean();
    if (!before) throw notFound('Your account');
    if (body.handle && body.handle !== before.handle) {
      if (isReservedHandle(body.handle) || body.handle.startsWith('deleted-')) {
        throw badRequest('That handle is reserved. Try another.', { handle: 'That handle is reserved.' });
      }
      const taken = await User.exists({ handle: body.handle, _id: { $ne: user!.id } });
      if (taken) throw new ApiError(409, 'conflict', 'That handle is taken. Try another.', { handle: 'That handle is taken.' });
      // Handles are profile URLs: changing them constantly breaks links and enables squatting.
      if (!(await hit({ key: `handle-change:${user!.id}`, limit: 3, windowMs: 24 * 60 * 60_000 })).allowed) {
        throw new ApiError(429, 'rate_limited', 'You can change your handle 3 times a day. Try again tomorrow.', { handle: 'Try again tomorrow.' });
      }
    }

    // Dotted keys, so changing one preference leaves the others alone.
    const set: Record<string, unknown> = { ...body };
    for (const [key, value] of Object.entries(prefs ?? {})) set[`prefs.${key}`] = value;
    await User.updateOne({ _id: user!.id }, { $set: set }, { runValidators: true });

    if (body.onboarded && !before.onboarded) {
      await notify(
        user!.id,
        'system',
        'Your profile is ready',
        'Save a hackathon near you to start your streak. You’ll get reminders before its deadline.',
        '/near-me'
      );
    }
    return { user: await loadMe(user!.id) };
  },
  { auth: 'required', rate: { limit: 30, windowMs: 60_000 }, content: 'profile' }
);

const Delete = z.object({ confirm: z.literal('DELETE', { error: 'Type DELETE to confirm.' }) });

/** A free "deleted-…" handle from the end of the id. */
async function deletedHandle(id: string): Promise<string> {
  for (const n of [6, 10, 14, 22]) {
    const candidate = `deleted-${id.slice(-n)}`;
    if (!(await User.exists({ handle: candidate, _id: { $ne: id } }))) return candidate;
  }
  return `deleted-${id.slice(-22)}`;
}

/**
 * Deletes the account: personal details are wiped and sign-in stops working. Threads,
 * replies, stories and team posts stay up, shown as "Former student".
 */
export const DELETE = route(
  async ({ req, user }) => {
    await readBody(req, Delete);
    const doc = await User.findOne({ _id: user!.id, deletedAt: null }).lean();
    if (!doc) throw notFound('Your account');
    const id = String(doc._id);

    await User.updateOne(
      { _id: id },
      {
        $set: {
          name: 'Former student',
          handle: await deletedHandle(id),
          emailVerified: null,
          providers: [],
          about: '',
          college: '',
          city: '',
          skills: [],
          bio: '',
          github: '',
          linkedin: '',
          lookingForTeam: false,
          followedCities: [],
          record: [],
          prefs: { reminders: false, digest: false, teamEmails: false },
          deletedAt: new Date(),
        },
        $unset: { email: 1, passwordHash: 1, image: 1 },
      }
    );

    // Private data goes; open team posts close so nobody waits on a reply that won't come.
    await Promise.all([
      SavedEvent.deleteMany({ userId: id }),
      Activity.deleteMany({ userId: id }),
      Notification.deleteMany({ userId: id }),
      AuthToken.deleteMany({ userId: id }),
      DigestSubscriber.deleteMany(doc.email ? { $or: [{ userId: id }, { email: doc.email }] } : { userId: id }),
      TeamPost.updateMany({ authorId: id, open: true }, { $set: { open: false } }),
      TeamRequest.updateMany({ fromUserId: id, status: 'pending' }, { $set: { status: 'withdrawn' } }),
      Invite.updateMany({ fromUserId: id, status: 'pending' }, { $set: { status: 'withdrawn' } }),
    ]);
    console.info(`[account] Deleted account ${id}`);
    return { ok: true };
  },
  { auth: 'required', rate: { limit: 3, windowMs: 60 * 60 * 1000, key: 'delete-account' } }
);

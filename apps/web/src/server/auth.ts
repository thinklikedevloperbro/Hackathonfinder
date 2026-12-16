import 'server-only';
import { getServerSession, type NextAuthOptions } from 'next-auth';
import { after } from 'next/server';
import CredentialsProvider from 'next-auth/providers/credentials';
import GitHubProvider from 'next-auth/providers/github';
import GoogleProvider from 'next-auth/providers/google';
import { connectDb, isDbConfigured, User, type Role } from '@hackathonfinder/db';
import { recordSignIn } from './analytics';
import { appUrl } from './appUrl';
import { enrollOnSignIn } from './mailAutomation';
import { resolveClientIp, ipConfigFromEnv } from '@/lib/security/ip';
import { canonicalEmail } from '@/lib/security/email';
import { cleanText, nameProblem } from '@/lib/security/input';
import { limitAll, lockedFor, lockFor, peekAll } from './rateLimit';
import { pendingPasswordMatches } from './registration';
import { findBlock } from './security/blocks';
import { cleanDeviceId, hashDevice } from './security/keys';
import { logSecurityEvent } from './security/events';
import { checkPassword, grantsAdmin, uniqueHandle } from './users';

// Keep NextAuth's OAuth URLs on the same public host users are visiting. In
// production, this also overrides an accidentally configured localhost value.
process.env.NEXTAUTH_URL = appUrl();

export interface SessionUser {
  id: string;
  handle: string;
  name: string;
  email: string;
  image?: string;
  role: Role;
  /** When this session signed in (ms): sessions older than an admin revocation are ended. */
  signedInAt?: number;
}

declare module 'next-auth' {
  interface Session {
    user: SessionUser;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    uid?: string;
    handle?: string;
    role?: Role;
    /** When the account was last checked against the database (ms). */
    checkedAt?: number;
    /** The account's passwordChangedAt when this session signed in (ms; 0 = never changed). */
    pwdAt?: number;
    /** When this session signed in (ms). */
    sat?: number;
  }
}

/** How often a signed-in session is re-checked, so a ban, a revoked session or a deleted account takes effect within 30 seconds (writes check at once). */
const RECHECK_MS = 30_000;

/** One sign-in keeps the session alive for a year on the same device; the client rolls the cookie every 15 minutes. */
const SESSION_MAX_AGE = 365 * 24 * 60 * 60;

/** bcrypt hash of a random string, compared against when no account matches. */
const DUMMY_HASH = '$2b$12$BHG6i1ZjLKkCB0P2eEQ3uexRyWbUXRGZQ0sA0YVU6niIbBhd9svXm';

/** Which sign-in buttons to show: OAuth providers only appear once their keys are set. */
export function enabledProviders() {
  return {
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    github: Boolean(process.env.GITHUB_ID && process.env.GITHUB_SECRET),
  };
}

function providers(): NextAuthOptions['providers'] {
  const list: NextAuthOptions['providers'] = [
    CredentialsProvider({
      id: 'credentials',
      name: 'Email and password',
      credentials: { email: { type: 'email' }, password: { type: 'password' }, deviceId: { type: 'text' } },
      async authorize(credentials, req) {
        const email = credentials?.email?.normalize('NFKC').trim().toLowerCase().slice(0, 254);
        const password = (credentials?.password ?? '').slice(0, 200);
        if (!email || !password) return null;
        const headers = (req?.headers ?? {}) as Record<string, string | undefined>;
        const ip = resolveClientIp((name) => headers[name], ipConfigFromEnv());
        const account = canonicalEmail(email) || email;
        const device = cleanDeviceId(credentials?.deviceId) || undefined;
        // Password guessing, counted in MongoDB across every server process. Only FAILED
        // sign-ins count, so students sharing one college or mobile IP never lock each other
        // out by signing in normally: 10 wrong passwords per account and 30 per IP every
        // 15 minutes, 100 per IP a day, then a 15-minute cooldown for that account.
        if ((await lockedFor(`login:${account}`)) > 0) throw new Error('TooManyAttempts');
        const loginRules = [
          { key: `login:acct:${account}`, limit: 10, windowMs: 15 * 60_000 },
          { key: `login:ip:${ip}`, limit: 30, windowMs: 15 * 60_000 },
          { key: `login:ip-day:${ip}`, limit: 100, windowMs: 24 * 60 * 60_000 },
          // One browser trying many accounts (credential stuffing through rotating proxies).
          ...(device ? [{ key: `login:dev:${hashDevice(device).slice(0, 32)}`, limit: 20, windowMs: 15 * 60_000 }] : []),
        ];
        const refuse = async (key?: string) => {
          if (key?.startsWith('login:acct:')) await lockFor(`login:${account}`, 15 * 60_000);
          logSecurityEvent({ type: 'login.locked', reason: key?.split(':')[1] ?? 'limit', severity: 'medium', ip, email, device });
        };
        const limited = await peekAll(loginRules);
        if (!limited.allowed) {
          await refuse(limited.key);
          throw new Error('TooManyAttempts');
        }
        /** Counts one failed attempt against every rule; locks the account once its limit is passed. */
        const countFailure = async () => {
          const after = await limitAll(loginRules);
          if (!after.allowed) await refuse(after.key);
        };
        if (await findBlock({ ip, email, device })) {
          logSecurityEvent({ type: 'block.hit', reason: 'login_blocked', ip, email });
          throw new Error('TooManyAttempts');
        }
        await connectDb();
        const user = await User.findOne({ email, deletedAt: null }).select('+passwordHash');
        if (!user?.passwordHash || user.isSample) {
          // A sign-up that hasn't entered its code yet: with the right password, say so (and only then).
          if (!user && (await pendingPasswordMatches(email, password))) throw new Error('EmailNotVerified');
          // Same work as a real check, so the response time doesn't reveal who has an account.
          await checkPassword(password, DUMMY_HASH);
          await countFailure();
          logSecurityEvent({ type: 'login.failed', reason: 'unknown_account', severity: 'info', ip, email, device });
          return null;
        }
        if (!(await checkPassword(password, user.passwordHash))) {
          await countFailure();
          logSecurityEvent({ type: 'login.failed', reason: 'wrong_password', severity: 'info', ip, email, device, userId: String(user._id) });
          return null;
        }
        // Only told after the right password, so it can't reveal who has an account.
        if (user.banned || user.quarantinedAt) throw new Error('AccountBanned');
        // Only email+password signups need the OTP. OAuth users are confirmed by their provider
        // in signIn() and are already marked verified in the database, so they log in directly.
        if (!user.emailVerified) throw new Error('EmailNotVerified');
        return { id: String(user._id), email: user.email, name: user.name, image: user.image };
      },
    }),
  ];
  const on = enabledProviders();
  if (on.google) {
    list.push(GoogleProvider({ clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! }));
  }
  if (on.github) {
    list.push(
      GitHubProvider({
        clientId: process.env.GITHUB_ID!,
        clientSecret: process.env.GITHUB_SECRET!,
        // next-auth takes the primary email even when GitHub hasn't verified it. Only a
        // verified address may sign in to (or link with) the account that uses it.
        userinfo: {
          url: 'https://api.github.com/user',
          async request({ client, tokens }) {
            const profile = await client.userinfo(tokens.access_token!);
            // If GitHub is slow or down, treat it as "no verified email", which safely fails the sign-in.
            const res = await fetch('https://api.github.com/user/emails', {
              headers: { Authorization: `token ${tokens.access_token}`, 'User-Agent': 'HackathonFinder' },
              signal: AbortSignal.timeout(8_000),
            }).catch(() => null);
            const emails: { email: string; primary: boolean; verified: boolean }[] = res?.ok ? await res.json() : [];
            const verified = emails.find((e) => e.primary && e.verified) ?? emails.find((e) => e.verified);
            return { ...profile, email: verified?.email ?? null, email_verified: Boolean(verified) };
          },
        },
      })
    );
  }
  return list;
}

/** Whether Google or GitHub vouched for the email it sent. Anything else is treated as unverified. */
function providerVerifiedEmail(provider: string, profile: unknown): boolean {
  const p = (profile ?? {}) as { email_verified?: unknown };
  if (provider === 'google' || provider === 'github') return p.email_verified === true;
  return false;
}

/** Finds or creates the student for an OAuth sign-in, linking the provider to an existing email. */
async function upsertOAuthUser(input: { provider: string; providerAccountId: string; email?: string | null; name?: string | null; image?: string | null }) {
  await connectDb();
  const email = input.email?.toLowerCase() ?? undefined;
  let user =
    (await User.findOne({ 'providers.provider': input.provider, 'providers.providerAccountId': input.providerAccountId })) ??
    (email ? await User.findOne({ email }) : null);

  if (!user) {
    // Provider names are user-typed too: anything that isn't a plain name falls back to "Student".
    const providerName = cleanText(input.name ?? '').slice(0, 60);
    const name = providerName && !nameProblem(providerName) ? providerName : 'Student';
    user = await User.create({
      email,
      emailVerified: email ? new Date() : null,
      name,
      handle: await uniqueHandle(name === 'Student' ? email?.split('@')[0] || 'student' : name),
      image: input.image ?? undefined,
      role: grantsAdmin({ email, emailVerified: email ? new Date() : null }) ? 'admin' : 'student',
      providers: [{ provider: input.provider, providerAccountId: input.providerAccountId }],
    });
    return user;
  }

  const linked = user.providers.some((p) => p.provider === input.provider && p.providerAccountId === input.providerAccountId);
  if (!linked) user.providers.push({ provider: input.provider, providerAccountId: input.providerAccountId });
  // The provider confirmed this email, so it counts as verified.
  if (email && user.email === email && !user.emailVerified) user.emailVerified = new Date();
  // The provider's photo only fills an empty profile the first time the account is linked,
  // so a student who removed their photo doesn't get it back on every sign-in.
  if (!linked && !user.image && input.image) user.image = input.image;
  if (grantsAdmin(user)) user.role = 'admin';
  await user.save();
  return user;
}

export const authOptions: NextAuthOptions = {
  providers: providers(),
  session: { strategy: 'jwt', maxAge: SESSION_MAX_AGE },
  // v4 signs the initial JWT with jwt.maxAge independently of session.maxAge;
  // keeping them equal avoids a long-lived cookie wrapping a short-lived token.
  jwt: { maxAge: SESSION_MAX_AGE },
  // In development a fixed secret keeps sessions across restarts; production must set NEXTAUTH_SECRET.
  secret: process.env.NEXTAUTH_SECRET || (process.env.NODE_ENV !== 'production' ? 'hackathonfinder-dev-secret-change-me' : undefined),
  pages: { signIn: '/login', error: '/login' },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!isDbConfigured()) return false;
      if (account && account.provider !== 'credentials') {
        if (user.email && (await findBlock({ email: user.email }))) return false;
        const dbUser = await upsertOAuthUser({
          provider: account.provider,
          providerAccountId: account.providerAccountId,
          // An unverified email would let anyone take over the account that uses it.
          email: providerVerifiedEmail(account.provider, profile) ? user.email : null,
          name: user.name,
          image: user.image,
        });
        if (dbUser.banned || dbUser.quarantinedAt || dbUser.deletedAt) return false;
        // Hand the database id to the jwt callback.
        user.id = String(dbUser._id);
      }
      return true;
    },
    async jwt({ token, user, trigger }) {
      // On sign-in, whenever the client calls update() after a profile change, and at most once a
      // minute otherwise, so role changes, bans and deleted accounts reach existing sessions quickly.
      const stale = Boolean(token.uid) && Date.now() - (token.checkedAt ?? 0) > RECHECK_MS;
      if (user?.id || trigger === 'update' || stale) {
        const id = user?.id ?? token.uid;
        if (id) {
          await connectDb();
          const dbUser = await User.findById(id).lean();
          // A deleted, banned or quarantined account stops being signed in at its next refresh.
          if (!dbUser || dbUser.deletedAt || dbUser.banned || dbUser.quarantinedAt) return {};
          // A password change or reset ends sessions that signed in before it.
          const pwdAt = dbUser.passwordChangedAt ? new Date(dbUser.passwordChangedAt).getTime() : 0;
          if (user?.id) {
            token.pwdAt = pwdAt;
            token.sat = Date.now();
          } else if (pwdAt > (token.pwdAt ?? 0)) return {};
          // An admin "revoke sessions" ends every session that signed in before it. Sessions from
          // before this field existed have no sign-in time and count as older.
          const revokedAt = dbUser.sessionsRevokedAt ? new Date(dbUser.sessionsRevokedAt).getTime() : 0;
          if (revokedAt && revokedAt > (token.sat ?? 0)) return {};
          token.uid = String(dbUser._id);
          token.handle = dbUser.handle;
          token.role = grantsAdmin(dbUser) ? 'admin' : dbUser.role;
          token.name = dbUser.name;
          token.email = dbUser.email;
          token.picture = dbUser.image;
          token.checkedAt = Date.now();
        }
      }
      return token;
    },
    async session({ session, token }) {
      session.user = {
        id: token.uid ?? '',
        handle: token.handle ?? '',
        name: token.name ?? '',
        email: token.email ?? '',
        image: token.picture ?? undefined,
        role: token.role ?? 'student',
        signedInAt: token.sat ?? 0,
      };
      return session;
    },
  },
  events: {
    async signIn({ user, account }) {
      if (!user?.id || !isDbConfigured()) return;
      await connectDb();
      const doc = await User.findById(user.id).select('email emailVerified').lean();
      // Confirmed ADMIN_EMAILS accounts are stored as admins too, so the admin pages and counts agree with the session.
      await User.updateOne({ _id: user.id }, { $set: { lastLoginAt: new Date(), ...(grantsAdmin(doc) ? { role: 'admin' } : {}) } });
      await recordSignIn(user.id, account?.provider).catch((err) => console.error('[auth] Could not record the sign-in:', err));
      // Start the onboarding sequence after the response, so a slow mail server
      // never holds up sign-in. Falls back to waiting if `after` is unavailable.
      const userId = user.id;
      const startOnboarding = () =>
        enrollOnSignIn(userId).catch((err) => console.error('[auth] Could not start the onboarding mail:', err));
      try {
        after(startOnboarding);
      } catch {
        await startOnboarding();
      }
    },
  },
};

/** The signed-in student for this request, or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  return session?.user?.id ? session.user : null;
}

import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z, type ZodType } from 'zod';
import { connectDb, DbNotConfiguredError, isDbConfigured, User } from '@hackathonfinder/db';
import { resolveClientIp, ipConfigFromEnv } from '@/lib/security/ip';
import { appUrl } from './appUrl';
import { getSessionUser, type SessionUser } from './auth';
import { hit } from './rateLimit';
import { findBlock } from './security/blocks';
import { assertCanCreate, type ContentKind } from './security/accountPolicy';
import { logSecurityEvent } from './security/events';

/** An error that becomes a JSON response: { error: { code, message, fields? } }. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
    public retryAfterSec?: number
  ) {
    super(message);
  }
}

export const badRequest = (message: string, fields?: Record<string, string>) => new ApiError(400, 'bad_request', message, fields);
export const unauthorized = () => new ApiError(401, 'unauthorized', 'Please sign in to do that.');
export const forbidden = (message = 'You can’t do that.') => new ApiError(403, 'forbidden', message);
export const notFound = (what = 'That') => new ApiError(404, 'not_found', `${what} wasn’t found.`);
export const conflict = (message: string) => new ApiError(409, 'conflict', message);
export const tooMany = (retryAfterSec = 60, message = 'You’re doing that too often. Try again in a little while.') =>
  new ApiError(429, 'rate_limited', message, undefined, retryAfterSec);

type Auth = 'none' | 'optional' | 'required' | 'admin';

interface Options {
  auth?: Auth;
  /**
   * e.g. { limit: 10, windowMs: 60_000 }: per account when signed in, per IP when signed out,
   * plus a per-IP ceiling (ipLimit, default 3x limit) for signed-in calls, so one address
   * can't rotate through many accounts. Counted in MongoDB, shared by every server process.
   */
  rate?: { limit: number; windowMs: number; key?: string; ipLimit?: number };
  /**
   * Marks a write that creates user content (posts, replies, messages, votes, …): the account
   * must have a confirmed email, and new or high-risk accounts get stricter daily caps.
   */
  content?: ContentKind;
  /**
   * Cross-site POST/PATCH/PUT/DELETE requests are refused. Set false only for endpoints that
   * other servers call with their own authentication (webhooks, cron).
   */
  sameOrigin?: boolean;
}

export interface Ctx<P = Record<string, string>> {
  req: NextRequest;
  params: P;
  user: SessionUser | null;
  ip: string;
}

type Handler<P> = (ctx: Ctx<P>) => Promise<unknown>;

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Banned and quarantined accounts can't post or change anything; deleted ones are signed out,
 * and so are sessions that signed in before an admin revoked them.
 */
async function assertActive(user: SessionUser, allowBanned = false): Promise<void> {
  if (!/^[a-f0-9]{24}$/i.test(user.id)) throw unauthorized();
  const doc = await User.findById(user.id).select('banned deletedAt quarantinedAt sessionsRevokedAt').lean();
  if (!doc || doc.deletedAt) throw new ApiError(401, 'unauthorized', 'Please sign in again.');
  if (doc.sessionsRevokedAt && new Date(doc.sessionsRevokedAt).getTime() > (user.signedInAt ?? 0)) {
    throw new ApiError(401, 'session_revoked', 'Please sign in again.');
  }
  if ((doc.banned || doc.quarantinedAt) && !allowBanned) {
    throw new ApiError(403, 'account_banned', 'Your account is suspended, so it can’t post or change anything.');
  }
}

/**
 * The visitor's address, believed only as far as the deployment's proxy setup allows
 * (TRUST_PROXY_HEADER / TRUSTED_PROXY_COUNT; see lib/security/ip.ts). Never the left-most
 * X-Forwarded-For entry, which the visitor can type.
 */
export function clientIp(req: Pick<NextRequest, 'headers'>): string {
  return resolveClientIp((name) => req.headers.get(name), ipConfigFromEnv());
}

/** Browsers send Origin (and Sec-Fetch-Site) on every POST/PATCH/PUT/DELETE; a different site is refused. */
export function isSameOrigin(req: NextRequest): boolean {
  if (req.headers.get('sec-fetch-site') === 'cross-site') return false;
  const origin = req.headers.get('origin');
  if (!origin || origin === 'null') return origin !== 'null';
  try {
    const host = new URL(origin).host;
    let site = '';
    try {
      site = new URL(appUrl()).host;
    } catch {
      // No configured site URL: the request's own host decides.
    }
    const allowed = new Set([req.headers.get('host') ?? '', req.nextUrl.host, site].filter(Boolean));
    return allowed.has(host);
  } catch {
    return false;
  }
}

/** Converts ObjectIds and Dates so responses are plain JSON. */
export function toJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value, (_k, v) => (v && typeof v === 'object' && v._bsontype === 'ObjectId' ? String(v) : v)));
}

/**
 * Wraps a route handler: connects to the database, checks sign-in, applies rate
 * limits, and turns errors into consistent JSON. Return a value to send it as JSON,
 * or a Response to send it as-is.
 */
export function route<P = Record<string, string>>(handler: Handler<P>, options: Options = {}) {
  const auth = options.auth ?? 'optional';
  // Next 15 passes route params as a Promise; handlers get them resolved.
  return async (req: NextRequest, context: { params: Promise<P> }) => {
    try {
      if (!isDbConfigured()) throw new DbNotConfiguredError();
      await connectDb();
      const user = auth === 'none' ? null : await getSessionUser();
      if ((auth === 'required' || auth === 'admin') && !user) throw unauthorized();
      if (auth === 'admin' && user?.role !== 'admin') throw forbidden('This is for admins only.');
      const ip = clientIp(req);
      const writing = !SAFE_METHODS.has(req.method);
      if (writing) {
        // Cross-site requests can't change anything (CSRF), whatever the cookie settings.
        if (options.sameOrigin !== false && !isSameOrigin(req)) {
          logSecurityEvent({ type: 'csrf.blocked', reason: 'cross_site_write', severity: 'medium', ip, userId: user?.id, path: req.nextUrl.pathname });
          throw forbidden('That request didn’t come from HackathonFinder.');
        }
        const blocked = await findBlock({ ip, userId: user?.id });
        if (blocked) {
          logSecurityEvent({ type: 'block.hit', reason: `blocked_${blocked}`, ip, userId: user?.id, path: req.nextUrl.pathname });
          throw forbidden('This action is temporarily blocked from your connection. Contact us if you think this is a mistake.');
        }
        // Sessions outlive a ban or a deleted account, so changes check the account itself.
        // A banned student may still delete their own account.
        if (user) await assertActive(user, req.method === 'DELETE' && req.nextUrl.pathname === '/api/me');
      }
      if (options.rate) {
        const name = options.rate.key ?? req.nextUrl.pathname;
        const rules = user
          ? [
              { key: `${name}:u:${user.id}`, limit: options.rate.limit, windowMs: options.rate.windowMs },
              { key: `${name}:ip:${ip}`, limit: options.rate.ipLimit ?? options.rate.limit * 3, windowMs: options.rate.windowMs },
            ]
          : [{ key: `${name}:ip:${ip}`, limit: options.rate.ipLimit ?? options.rate.limit, windowMs: options.rate.windowMs }];
        for (const rule of rules) {
          const result = await hit(rule);
          if (!result.allowed) {
            logSecurityEvent({ type: 'rate_limited', reason: name.slice(0, 60), ip, userId: user?.id, path: req.nextUrl.pathname, meta: { limit: rule.limit, windowMs: rule.windowMs } });
            throw tooMany(result.retryAfterSec);
          }
        }
      }
      if (options.content && writing) {
        if (!user) throw unauthorized();
        await assertCanCreate(user.id, options.content, ip);
      }
      const params = (context?.params ? await context.params : undefined) ?? ({} as P);
      const result = await handler({ req, params, user, ip });
      if (result instanceof Response) return result;
      return NextResponse.json(toJson(result ?? { ok: true }));
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    const headers = err.retryAfterSec ? { 'Retry-After': String(err.retryAfterSec) } : undefined;
    return NextResponse.json({ error: { code: err.code, message: err.message, fields: err.fields } }, { status: err.status, headers });
  }
  if (err instanceof DbNotConfiguredError) {
    return NextResponse.json(
      { error: { code: 'db_not_configured', message: 'The database isn’t connected yet. Accounts and posting need it.' } },
      { status: 503 }
    );
  }
  if (err && typeof err === 'object' && 'code' in err && (err as { code: unknown }).code === 11000) {
    return NextResponse.json({ error: { code: 'conflict', message: 'That already exists.' } }, { status: 409 });
  }
  console.error('[api] Unexpected error:', err);
  return NextResponse.json({ error: { code: 'server_error', message: 'Something went wrong on our side. Please try again.' } }, { status: 500 });
}

function zodFields(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_';
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}

/** Validates the JSON body; 400 with per-field messages when it doesn't match. */
export async function readBody<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw badRequest('Send the details as JSON.');
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw badRequest('Some details need fixing.', zodFields(parsed.error));
  return parsed.data;
}

/** Validates query-string parameters. */
export function readQuery<T>(req: NextRequest, schema: ZodType<T>): T {
  const raw: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((v, k) => (raw[k] = v));
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw badRequest('Some filters need fixing.', zodFields(parsed.error));
  return parsed.data;
}

export const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Not a valid id.');

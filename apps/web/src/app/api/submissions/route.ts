import { NextResponse, type NextRequest } from 'next/server';
import { forbidden, route } from '@/server/api';
import { siteUrl } from '@/server/email';
import { createSubmission, readSubmission } from '@/server/submissions';

// The browser extension posts from chrome-extension://<id> with the student's cookies.
// Set EXTENSION_IDS (comma-separated) to accept only our published extension.
function allowedOrigin(origin: string | null): string | null {
  if (!origin) return null;
  if (origin.startsWith('chrome-extension://')) {
    const ids = (process.env.EXTENSION_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const id = origin.slice('chrome-extension://'.length);
    // In production only our published extension may call the API. Local dev stays open.
    if (!ids.length) return process.env.NODE_ENV === 'production' ? null : origin;
    return ids.includes(id) ? origin : null;
  }
  try {
    return origin === new URL(siteUrl()).origin ? origin : null;
  } catch {
    return null;
  }
}

function corsHeaders(req: NextRequest): Record<string, string> {
  const origin = allowedOrigin(req.headers.get('origin'));
  if (!origin) return { Vary: 'Origin' };
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
    ...(req.headers.get('access-control-request-private-network') === 'true' ? { 'Access-Control-Allow-Private-Network': 'true' } : {}),
  };
}

const submit = route(
  async ({ req, user, ip }) => {
    // Our own pages and the published extension only (the extension's origin isn't ours, so the
    // generic same-origin check is replaced by this allow-list).
    const origin = req.headers.get('origin');
    if ((origin && !allowedOrigin(origin)) || (req.headers.get('sec-fetch-site') === 'cross-site' && !origin?.startsWith('chrome-extension://'))) {
      throw forbidden('That request didn’t come from HackathonFinder.');
    }
    return createSubmission(await readSubmission(req), { user, ip });
  },
  // Anonymous submissions run AI extraction, so signed-out callers get a tight per-IP budget.
  { auth: 'optional', sameOrigin: false, rate: { limit: 20, windowMs: 60 * 60 * 1000, key: 'submissions', ipLimit: 10 } }
);

/**
 * "Submit a hackathon": a student's quick share (link, message or poster), the
 * organizer form, or the browser extension. Returns { id, status } where status is
 * "pending" (in the review queue) or "duplicate" (with hackathonSlug when it's live).
 */
export async function POST(req: NextRequest, context: { params: Promise<Record<string, string>> }) {
  const res = await submit(req, context);
  for (const [key, value] of Object.entries(corsHeaders(req))) res.headers.set(key, value);
  return res;
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

import { NextResponse, type NextRequest } from 'next/server';
import { route } from '@/server/api';
import { rateLimit } from '@/server/rateLimit';
import { createSubmission, SubmissionBody } from '@/server/submissions';
import { firstLink, messagesIn, validSignature } from '@/server/whatsapp';

// WhatsApp intake through Meta's official WhatsApp Cloud API. Nobody can read WhatsApp
// groups from outside, so students forward a hackathon message, link or poster to the
// HackathonFinder WhatsApp number; Meta calls this webhook and each message becomes a
// quick share in the review queue (the same path as "Submit a hackathon" on the site).
//
// Set up (developers.facebook.com → WhatsApp → Configuration):
//   Callback URL     https://hackathonfinder.in/api/whatsapp
//   Verify token     WHATSAPP_VERIFY_TOKEN (any long random string, same in both places)
//   Subscribe to     messages
// Env: WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET (app settings → basic; signs every call),
//      WHATSAPP_TOKEN (a system-user access token), WHATSAPP_PHONE_NUMBER_ID (for the reply).

const GRAPH = 'https://graph.facebook.com/v21.0';
const MAX_POSTER_BYTES = 5 * 1024 * 1024;

function configured(): boolean {
  return Boolean(process.env.WHATSAPP_VERIFY_TOKEN && process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_TOKEN);
}

/** Meta's subscription check: echo the challenge when the verify token matches. */
export function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!token || p.get('hub.mode') !== 'subscribe' || p.get('hub.verify_token') !== token) {
    return new NextResponse('Forbidden', { status: 403 });
  }
  return new NextResponse(p.get('hub.challenge') ?? '', { status: 200, headers: { 'content-type': 'text/plain' } });
}

/** The poster's bytes through the Cloud API's media endpoint (images only, size capped). */
async function downloadMedia(id: string): Promise<Buffer | null> {
  const auth = { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` };
  const meta = await fetch(`${GRAPH}/${encodeURIComponent(id)}`, { headers: auth, signal: AbortSignal.timeout(10_000) });
  if (!meta.ok) return null;
  const info = (await meta.json()) as { url?: string; mime_type?: string; file_size?: number };
  if (!info.url || !/^image\/(jpeg|png|webp)$/.test(info.mime_type ?? '') || (info.file_size ?? 0) > MAX_POSTER_BYTES) return null;
  const file = await fetch(info.url, { headers: auth, signal: AbortSignal.timeout(15_000) });
  if (!file.ok) return null;
  const bytes = Buffer.from(await file.arrayBuffer());
  return bytes.length <= MAX_POSTER_BYTES ? bytes : null;
}

/** A short reply in the open 24-hour window; failures are ignored. */
async function reply(to: string, body: string): Promise<void> {
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!phoneId || !/^\d+$/.test(phoneId) || !/^\d{6,16}$/.test(to)) return;
  await fetch(`${GRAPH}/${phoneId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body } }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
}

const receive = route(
  async ({ req, ip }) => {
    if (!configured()) return new NextResponse('WhatsApp intake is not set up', { status: 404 });
    const raw = await req.text();
    if (!validSignature(raw, req.headers.get('x-hub-signature-256'), process.env.WHATSAPP_APP_SECRET!)) {
      return new NextResponse('Bad signature', { status: 401 });
    }
    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      return { ok: true };
    }
    for (const m of messagesIn(payload).slice(0, 5)) {
      const from = String(m.from ?? '');
      // Per sender, so one person forwarding a whole group can't flood the queue.
      if (!from || !(await rateLimit(`whatsapp:${from}`, 15, 60 * 60 * 1000))) continue;
      const text = (m.text?.body ?? m.image?.caption ?? m.document?.caption ?? '').slice(0, 5000);
      const mediaId = m.image?.id ?? (m.document?.mime_type?.startsWith('image/') ? m.document.id : undefined);
      const poster = mediaId ? await downloadMedia(mediaId).catch(() => null) : null;
      const url = firstLink(text);
      if (!poster && !url && text.length < 20) {
        await reply(from, 'Send us a hackathon link, poster or the full message, and we will add it to HackathonFinder.');
        continue;
      }
      const parsed = SubmissionBody.safeParse({ kind: 'quick', seenOn: 'whatsapp', url, message: text || undefined });
      if (!parsed.success) continue;
      try {
        const res = await createSubmission({ body: parsed.data, poster }, { user: null, ip });
        await reply(
          from,
          res.status === 'duplicate'
            ? 'Thanks! We already have this one on HackathonFinder.'
            : 'Thanks! We got it. Once it is checked it will show up on hackathonfinder.in.'
        );
      } catch {
        // A bad message never fails the webhook: Meta would keep retrying it.
      }
    }
    // Meta only needs a 200; anything else makes it retry.
    return { ok: true };
  },
  { auth: 'none' }
);

export async function POST(req: NextRequest, context: { params: Promise<Record<string, string>> }) {
  return receive(req, context);
}

import { createHmac, timingSafeEqual } from 'node:crypto';

// Helpers for the WhatsApp Cloud API webhook (app/api/whatsapp/route.ts).

/** True when X-Hub-Signature-256 is the HMAC-SHA256 of the raw body with the app secret. */
export function validSignature(raw: string, header: string | null, secret: string): boolean {
  if (!secret || !header?.startsWith('sha256=')) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(raw, 'utf8').digest('hex'));
  const given = Buffer.from(header.slice('sha256='.length));
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export interface WaMessage {
  id?: string;
  from?: string;
  type?: string;
  text?: { body?: string };
  image?: { id?: string; caption?: string; mime_type?: string };
  document?: { id?: string; caption?: string; mime_type?: string };
}

/** Every message in a webhook payload (status updates and other events have none). */
export function messagesIn(payload: unknown): WaMessage[] {
  const out: WaMessage[] = [];
  const entries = (payload as { entry?: { changes?: { value?: { messages?: WaMessage[] } }[] }[] })?.entry ?? [];
  for (const e of Array.isArray(entries) ? entries : []) for (const c of e?.changes ?? []) for (const m of c?.value?.messages ?? []) out.push(m);
  return out;
}

/** The first http(s) link in a message. */
export function firstLink(text: string): string | undefined {
  return text.match(/https?:\/\/[^\s<>"')]+/i)?.[0];
}

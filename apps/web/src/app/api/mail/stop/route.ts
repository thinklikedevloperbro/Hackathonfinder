import type { NextRequest } from 'next/server';
import { connectDb, isDbConfigured, MailEnrollment } from '@hackathonfinder/db';

const TOKEN = /^[A-Za-z0-9_-]{20,80}$/;

function page(title: string, message: string, status: number, formToken?: string): Response {
  const form = formToken
    ? `<form method="post" action="/api/mail/stop?token=${formToken}" style="margin:0"><button type="submit" style="background:#ffc629;color:#16130f;padding:12px 20px;border:0;border-radius:6px;font:inherit;font-weight:700;cursor:pointer">Stop these emails</button></form>`
    : `<a href="/hackathons" style="background:#ffc629;color:#16130f;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:700;display:inline-block">Browse hackathons</a>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · HackathonFinder</title></head><body style="margin:0;background:#f9fafc;font-family:Arial,sans-serif;color:#16130f"><main style="max-width:520px;margin:80px auto;padding:0 24px"><h1 style="font-size:24px;margin:0 0 12px">${title}</h1><p style="line-height:1.6;margin:0 0 24px">${message}</p>${form}</main></body></html>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

async function stop(token: string): Promise<boolean> {
  if (!isDbConfigured()) return false;
  await connectDb();
  const result = await MailEnrollment.updateOne(
    { stopToken: token },
    { $set: { status: 'stopped', nextSendAt: null, lastError: '' } }
  );
  return result.matchedCount > 0;
}

/**
 * Stop link from the onboarding emails. GET only shows a confirmation button so
 * mail scanners cannot unsubscribe someone by opening the link; POST does it.
 * The random token is the only credential, and only the recipient has it.
 */
export async function GET(req: NextRequest): Promise<Response> {
  const token = req.nextUrl.searchParams.get('token')?.trim() ?? '';
  if (!TOKEN.test(token)) {
    return page('That link is incomplete', 'Open the stop link from the bottom of the email again.', 400);
  }
  if (!isDbConfigured()) {
    return page('Mail is not set up yet', 'The site database is not configured, so there is nothing to stop.', 503);
  }
  await connectDb();
  const exists = await MailEnrollment.exists({ stopToken: token });
  if (!exists) {
    return page('That link is no longer active', 'You may have already stopped these emails, or the link has expired.', 404);
  }
  return page(
    'Stop onboarding emails?',
    'You will stop getting the welcome series. Your account stays exactly as it is, and you can still browse hackathons whenever you like.',
    200,
    token
  );
}

export async function POST(req: NextRequest): Promise<Response> {
  const token = req.nextUrl.searchParams.get('token')?.trim() ?? '';
  if (!TOKEN.test(token)) {
    return page('That link is incomplete', 'Open the stop link from the bottom of the email again.', 400);
  }
  if (!isDbConfigured()) {
    return page('Mail is not set up yet', 'The site database is not configured, so there is nothing to stop.', 503);
  }
  if (!(await stop(token))) {
    return page('That link is no longer active', 'You may have already stopped these emails, or the link has expired.', 404);
  }
  return page('You’re all set', 'We won’t send you any more onboarding emails. You can still browse hackathons whenever you like.', 200);
}

import { NextResponse, type NextRequest } from 'next/server';
import { connectDb, Hackathon, isDbConfigured } from '@hackathonfinder/db';
import { recordRegisterClick } from '@/server/analytics';
import { getSessionUser } from '@/server/auth';
import { clientIp } from '@/server/api';
import { limitAll } from '@/server/rateLimit';

/** "Register on official site": counts the click for the organizer, then sends the student there. */
export async function GET(req: NextRequest, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  let url: string | undefined;
  if (isDbConfigured()) {
    await connectDb();
    // Clicks feed the trending score, so one address counts once per listing every 30 minutes
    // and 60 listings an hour; repeat clicks still redirect, they just aren't counted.
    const ip = clientIp(req);
    const counts = (
      await limitAll([
        { key: `go:${ip}:${params.slug}`, limit: 1, windowMs: 30 * 60_000 },
        { key: `go:${ip}`, limit: 60, windowMs: 60 * 60_000 },
      ])
    ).allowed;
    const doc = counts
      ? await Hackathon.findOneAndUpdate({ slug: params.slug, state: 'live' }, { $inc: { 'stats.registerClicks': 1 } }, { returnDocument: 'before' }).select('registrationUrl').lean()
      : await Hackathon.findOne({ slug: params.slug, state: 'live' }).select('registrationUrl').lean();
    url = doc?.registrationUrl;
    if (doc && counts) {
      // For the admin analytics (who clicked through, from which page). Never blocks the redirect on failure.
      try {
        const user = await getSessionUser().catch(() => null);
        await recordRegisterClick(req, params.slug, user?.id);
      } catch (err) {
        console.error('[go] Could not record the register click:', err);
      }
    }
  }
  // Only ever redirect to http(s) links, never javascript: or relative tricks.
  if (!url || !/^https?:\/\//i.test(url)) return NextResponse.redirect(new URL(`/hackathons/${params.slug}`, req.nextUrl.origin));
  return NextResponse.redirect(url, 302);
}

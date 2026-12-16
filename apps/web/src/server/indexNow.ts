import 'server-only';
import { Hackathon, connectDb, isDbConfigured } from '@hackathonfinder/db';
import { siteConfig } from '@/data/siteConfig';
import { abs } from '@/lib/seo';

/**
 * IndexNow: tells Bing (and through it Edge, DuckDuckGo, Yahoo, Ecosia and ChatGPT search),
 * Yandex, Seznam and Naver that pages were added or changed, so a new listing is crawled in
 * minutes instead of on the next routine crawl. Google does not use IndexNow; it reads the
 * sitemap. Off until INDEXNOW_KEY is set. The key is public by design: it is served at
 * /indexnow-key.txt so the search engines can confirm this site sent the list.
 */

const ENDPOINT = 'https://api.indexnow.org/indexnow';
/** The protocol's limit per request. */
const MAX_URLS = 10_000;

/** INDEXNOW_KEY, when it is valid for the protocol (8–128 letters, digits or dashes). */
export function indexNowKey(): string | null {
  const key = process.env.INDEXNOW_KEY?.trim();
  return key && /^[A-Za-z0-9-]{8,128}$/.test(key) ? key : null;
}

export interface IndexNowResult {
  submitted: number;
  status?: number;
  skipped?: 'not_configured' | 'nothing_to_send';
}

/** Submits site paths ("/hackathons/x") or absolute URLs on this site. Never throws. */
export async function submitToIndexNow(pathsOrUrls: string[], fetchImpl: typeof fetch = fetch): Promise<IndexNowResult> {
  const key = indexNowKey();
  if (!key) return { submitted: 0, skipped: 'not_configured' };
  const host = new URL(siteConfig.url).host;
  const urls = [...new Set(pathsOrUrls.map((p) => abs(p)))].filter((u) => new URL(u).host === host).slice(0, MAX_URLS);
  if (!urls.length) return { submitted: 0, skipped: 'nothing_to_send' };
  try {
    const res = await fetchImpl(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key, keyLocation: abs('/indexnow-key.txt'), urlList: urls }),
      signal: AbortSignal.timeout(20_000),
    });
    // 200 and 202 both mean accepted; 4xx means the key or the URLs were refused.
    if (!res.ok) console.warn(`[indexnow] ${res.status} ${(await res.text()).slice(0, 200)}`);
    return { submitted: res.ok ? urls.length : 0, status: res.status };
  } catch (err) {
    console.warn('[indexnow] request failed:', err instanceof Error ? err.message : err);
    return { submitted: 0 };
  }
}

/** The listing pages a new event changes: they show it, so they are worth a fresh crawl too. */
const HUB_PATHS = ['/', '/hackathons', '/near-me', '/new-hackathons', '/closing-soon', '/calendar', '/events'];

/**
 * Live listings added or changed in the last `hours`, plus the hub pages and the city pages
 * they appear on. Called by /api/cron/indexnow every few hours; resubmitting a URL is harmless.
 */
export async function submitRecentListings(hours = 7, now: Date = new Date()): Promise<IndexNowResult & { listings: number }> {
  if (!indexNowKey()) return { submitted: 0, skipped: 'not_configured', listings: 0 };
  if (!isDbConfigured()) return { submitted: 0, skipped: 'nothing_to_send', listings: 0 };
  await connectDb();
  const since = new Date(now.getTime() - hours * 60 * 60_000);
  const docs = await Hackathon.find({ state: 'live', flags: { $ne: 'sample' }, updatedAt: { $gte: since }, endDate: { $gte: now } })
    .select('slug city mode')
    .limit(5_000)
    .lean<{ slug: string; city?: string; mode?: string }[]>();
  if (!docs.length) return { submitted: 0, skipped: 'nothing_to_send', listings: 0 };
  const cities = [...new Set(docs.filter((d) => d.mode !== 'online' && d.city).map((d) => `/cities/${d.city}`))];
  const result = await submitToIndexNow([...docs.map((d) => `/hackathons/${d.slug}`), ...cities, ...HUB_PATHS]);
  return { ...result, listings: docs.length };
}

import 'server-only';
import { revalidateTag, unstable_cache } from 'next/cache';
import { connectDb, Hackathon, isDbConfigured, toHackathon } from '@hackathonfinder/db';
import { computeStatus, daysUntil, isTechEvent, type Hackathon as Listing } from '@hackathonfinder/shared';
import type { HackathonSnapshot, HackathonView } from '@/lib/hackathons';

const DAY = 24 * 60 * 60 * 1000;
// Finished events stay listed (status "completed") this long, so "All events" has history.
const KEEP_FINISHED_DAYS = 60;

function view(h: Listing, now: Date): HackathonView {
  return { ...h, status: computeStatus(h, now), daysToDeadline: daysUntil(h.registrationDeadline, now) };
}

/** Cache tag for the listing documents; see listingsChanged(). */
export const LISTINGS_TAG = 'listings';

/**
 * The live listing documents, read from MongoDB at most every five minutes and shared by every
 * page and visitor (Next's data cache), instead of a full collection read on every request.
 * Admin edits and scrapes clear it at once through listingsChanged(). The cutoff is a day, so the
 * cache key changes once a day rather than every request.
 */
const loadListings = unstable_cache(
  async (cutoffIso: string): Promise<Listing[]> => {
    await connectDb();
    const docs = await Hackathon.find({
      state: 'live',
      // Leftover preview listings (flag "sample") never reach students.
      flags: { $ne: 'sample' },
      endDate: { $gte: new Date(cutoffIso) },
    })
      .sort({ registrationDeadline: 1 })
      .lean();
    return docs.map(toHackathon);
  },
  ['listings-v2'],
  { revalidate: 300, tags: [LISTINGS_TAG] }
);

/** Call after anything adds, edits or removes a listing, so every page shows it straight away. */
export function listingsChanged(): void {
  try {
    revalidateTag(LISTINGS_TAG);
  } catch {
    // Outside a request (e.g. the local scrape scheduler) there is nothing to clear; the cache expires in 5 minutes.
  }
}

/**
 * Which listings a page wants. Hackathon pages, counts and digests get hackathon-style events
 * only (the default); tech events (DevFests, meetups, conferences) appear only where asked for:
 * the Tech events page, the explorer's Type filter, saved lists, the sitemap and their own pages.
 */
export type ListingScope = 'hackathons' | 'tech' | 'all';

const inScope = (scope: ListingScope) => (h: Listing) => (scope === 'all' ? true : scope === 'tech' ? isTechEvent(h.type) : !isTechEvent(h.type));

/**
 * Every live listing in `scope` with its status worked out for "now". Statuses are computed per
 * request, so deadlines are exact even when the documents come from the cache. Without a database
 * configured the list is empty: we never show made-up events.
 */
export async function getHackathons(now: Date = new Date(), scope: ListingScope = 'hackathons'): Promise<HackathonSnapshot> {
  if (!isDbConfigured()) return { nowIso: now.toISOString(), items: [] };
  const cutoff = new Date(now.getTime() - KEEP_FINISHED_DAYS * DAY);
  cutoff.setUTCHours(0, 0, 0, 0);
  let listings: Listing[];
  try {
    listings = await loadListings(cutoff.toISOString());
  } catch (err) {
    // `next build` pre-renders pages; a wrong password or blocked IP there must not fail the whole
    // deploy. The pages refresh themselves from the live database within five minutes of starting.
    // At runtime we still throw, so a hiccup never replaces a good cached page with an empty one.
    if (process.env.NEXT_PHASE !== 'phase-production-build') throw err;
    console.warn('[build] database unavailable, pre-rendering without listings:', (err as Error).message);
    return { nowIso: now.toISOString(), items: [] };
  }
  return { nowIso: now.toISOString(), items: listings.filter(inScope(scope)).map((h) => view(h, now)) };
}

/** One listing by slug (hackathon or tech event), plus the listings of its kind (for "similar" and related sections). */
export async function getHackathon(slug: string, now: Date = new Date()) {
  const all = await getHackathons(now, 'all');
  let item = all.items.find((h) => h.slug === slug);
  // Older finished events aren't in the snapshot, but their pages should still open.
  if (!item && isDbConfigured()) {
    const doc = await Hackathon.findOne({ slug, state: 'live', flags: { $ne: 'sample' } }).lean();
    if (doc) item = view(toHackathon(doc), now);
  }
  if (!item) return null;
  const kind = inScope(isTechEvent(item.type) ? 'tech' : 'hackathons');
  return { ...all, items: all.items.filter(kind), item };
}

/** Counts a view of an event page. Fire-and-forget; never blocks rendering. */
export function countView(slug: string): void {
  if (!isDbConfigured()) return;
  connectDb()
    .then(() => Hackathon.updateOne({ slug }, { $inc: { 'stats.views': 1 } }))
    .catch(() => {});
}

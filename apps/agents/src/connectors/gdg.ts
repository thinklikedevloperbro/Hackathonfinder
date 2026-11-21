import { isTechEventTitle } from '@hackathonfinder/ai';
import { CITIES } from '@hackathonfinder/shared';
import { errorMessage } from '../errors';
import { eventToCandidate } from '../html';
import { cleanLine } from '../text';
import type { Connector, ConnectorContext, RawCandidate } from '../types';

// Google Developer Groups (gdg.community.dev): DevFests, Build with AI, study jams and the
// meetups of every GDG and GDG on Campus chapter. Its JSON API sits under /api/, which
// robots.txt disallows, so we use what it publishes for crawlers instead: a sitemap of event
// pages per month (sitemap-events-YYYY-MM.xml) and, on each event page, a schema.org Event
// with the dates, venue, country, banner and registration link. Event pages are large and
// the site asks for two seconds between requests, so we open only events of chapters in
// India (the chapter's name is in the page address) and only once (the runner reads the page
// for new events and ones without a banner).

const SITE = 'https://gdg.community.dev';
const MONTHS_AHEAD = 3;
const MAX_EVENTS = 400;

/** Indian places that appear in GDG chapter names, beyond our catalog cities. */
const INDIAN_PLACES =
  'india|bengaluru|bangalore|new-delhi|delhi|gurugram|gurgaon|noida|greater-noida|navi-mumbai|thane|kochi|cochin|trivandrum|thiruvananthapuram|coimbatore|madurai|vizag|visakhapatnam|vijayawada|nagpur|nashik|indore|bhopal|jaipur|lucknow|kanpur|chandigarh|mohali|ludhiana|ahmedabad|gandhinagar|vadodara|baroda|surat|rajkot|bhubaneswar|kolkata|guwahati|patna|ranchi|dehradun|mysore|mysuru|mangalore|mangaluru|hubli|belgaum|belagavi|goa|kozhikode|calicut|thrissur|trichy|tiruchirappalli|vellore|warangal|aurangabad|kolhapur|solapur|amravati|jabalpur|gwalior|raipur|jodhpur|udaipur|agra|varanasi|prayagraj|meerut|ghaziabad|faridabad|amritsar|jalandhar|srinagar|jammu|shimla|siliguri|durgapur|tirupati|guntur|nellore|manipal|pondicherry|puducherry|kerala|tamil-nadu|maharashtra|karnataka|telangana|gujarat|punjab|rajasthan|odisha|bihar|assam|chennai|hyderabad|secunderabad|pune|mumbai';

const PLACE_NAMES = [...new Set([...CITIES.map((c) => c.slug), ...INDIAN_PLACES.split('|')])];
/** "google-gdg-pune", "google-gdg-cloud-mumbai", "google-gdg-on-campus-<college>-vasai-india" → in India. */
const INDIAN_CHAPTER = new RegExp(`^google-gdg-(?:on-campus-)?(?:[a-z0-9]+-)*?(?:${PLACE_NAMES.join('|')})(?:-|$)`, 'i');

const titleCase = (s: string) =>
  s
    .split('-')
    .filter(Boolean)
    .map((w) => (/^(gdg|ai|ml|io|ui|ux|api|gcp|aws|devfest)$/i.test(w) ? (w.toLowerCase() === 'devfest' ? 'DevFest' : w.toUpperCase()) : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');

/** The event page's address parts: chapter ("google-gdg-pune") and event ("devfest-pune-2026"). */
export function gdgSlugParts(url: string): { chapter: string; event: string } | null {
  const m = url.match(/\/events\/details\/([a-z0-9-]+?)-presents-([a-z0-9-]+?)\/?$/i);
  return m ? { chapter: m[1].toLowerCase(), event: m[2].toLowerCase() } : null;
}

export const isIndianChapter = (chapter: string) => INDIAN_CHAPTER.test(chapter);

/** "google-gdg-pune" → "GDG Pune"; "google-gdg-on-campus-<college…>-india" → "GDG on Campus <College…>". */
export function chapterName(chapter: string): string {
  const rest = chapter.replace(/^google-gdg-/, '');
  if (rest.startsWith('on-campus-')) return `GDG on Campus ${titleCase(rest.slice('on-campus-'.length).replace(/-india$/, ''))}`;
  return `GDG ${titleCase(rest)}`;
}

/** A sitemap entry as a first candidate (title from the address); the event page fills in the rest. */
export function gdgListCandidate(url: string): RawCandidate | null {
  const parts = gdgSlugParts(url);
  if (!parts || !isIndianChapter(parts.chapter)) return null;
  const title = cleanLine(titleCase(parts.event.replace(/-\d+$/, '')), 140);
  return {
    externalId: `${parts.chapter}/${parts.event}`,
    url,
    title,
    text: title,
    data: { title, organizer: chapterName(parts.chapter), registrationUrl: url, type: isTechEventTitle(title) || !/hack|ideathon|buildathon|jam/i.test(title) ? 'tech-event' : undefined },
    imageUrls: [],
  };
}

/** The event page's schema.org Event, mapped for our pipeline: a GDG event is a tech event unless it's a hackathon. */
export function gdgApplyEvent(c: RawCandidate, ev: Record<string, unknown>): RawCandidate {
  const read = eventToCandidate(ev, c.url);
  if (!read) return c;
  const title = read.title ?? c.title ?? '';
  const hackathonStyle = !isTechEventTitle(title) && /hack|ideathon|buildathon|makeathon|game ?jam|challenge|competition/i.test(title);
  const online = read.data.mode === 'online';
  return {
    ...c,
    title,
    text: read.text,
    imageUrls: read.imageUrls,
    data: {
      ...read.data,
      // The chapter, not "Google Developer Groups" (every page says that).
      organizer: c.data.organizer,
      // The GDG page has the details and the RSVP button; a Google Form link alone says little.
      registrationUrl: c.url,
      // RSVPs stay open until the event starts.
      registrationDeadline: read.data.registrationDeadline ?? read.data.startDate,
      deadlineAssumed: !read.data.registrationDeadline,
      // The chapter is in India (its address says so); online events have no address of their own.
      country: online ? 'India' : read.data.country,
      type: hackathonStyle ? undefined : 'tech-event',
    },
  };
}

function monthsFrom(now: Date, count: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

export const gdg: Connector = {
  slug: 'gdg',
  name: 'Google Developer Groups',
  kind: 'events',
  defaultSchedule: '0 2,14 * * *',
  description: 'DevFests, Build with AI, study jams and meetups of GDG and GDG on Campus chapters in India (monthly event sitemaps and each event page’s schema.org data).',
  trust: 0.9,
  extract: 'missing',
  async fetch(ctx: ConnectorContext): Promise<RawCandidate[]> {
    ctx.http.setHostDelay('gdg.community.dev', 2000);
    const out = new Map<string, RawCandidate>();
    let read = 0;
    let failed = 0;
    const months = monthsFrom(ctx.now, Number(ctx.source.config.monthsAhead) || MONTHS_AHEAD);
    for (const month of months) {
      ctx.progress?.(`GDG: events of ${month}`);
      try {
        const xml = (await ctx.http.request(`${SITE}/sitemap-events-${month}.xml`, { accept: 'application/xml,text/xml', maxBytes: 8 * 1024 * 1024, retries: 1 })).text();
        for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
          read++;
          const c = gdgListCandidate(m[1]);
          if (c && !out.has(c.url)) out.set(c.url, c);
        }
      } catch (err) {
        failed++;
        ctx.warn(`gdg: sitemap for ${month} failed (${errorMessage(err)})`);
      }
    }
    if (failed === months.length) throw new Error('gdg.community.dev: no event sitemap could be read');
    ctx.log(`gdg: ${out.size} events of chapters in India among ${read} in ${months.join(', ')}`);
    return [...out.values()].slice(0, Math.min(ctx.limit, MAX_EVENTS));
  },
  async detail(c: RawCandidate, ctx: ConnectorContext): Promise<RawCandidate> {
    const page = await ctx.http.fetchHtml(c.url, { maxBytes: 4 * 1024 * 1024, timeoutMs: 30_000, retries: 1 });
    const ev = page.events[0];
    return ev ? gdgApplyEvent(c, ev) : c;
  },
};

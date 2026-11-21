import { isTechEventTitle } from '@hackathonfinder/ai';
import { CITIES, type City } from '@hackathonfinder/shared';
import { errorMessage } from '../errors';
import { HACKATHON_WORDS, cleanLine } from '../text';
import type { CandidateData, Connector, ConnectorContext, RawCandidate } from '../types';
import { arr, firstImage, isObj, num, str, type Obj } from './util';

// Luma (lu.ma) is where most startup and company hackathons in Indian cities are listed
// now (Bengaluru, Mumbai, Delhi NCR, Hyderabad, Pune), along with DevFests, GDG and AI
// meetups, developer conferences and coding workshops (listed as tech events). Its public discover API, the one
// lu.ma/discover uses, takes a search term and a point, and returns nearby public events
// with exact venue coordinates, IST times, the cover and the RSVP count. robots.txt on
// api.lu.ma only disallows /insights/. We ask once per city and term, a second apart.

const API = 'https://api.lu.ma/discover/get-paginated-events';
const TERMS = ['hackathon', 'buildathon', 'ideathon'];
/** Searches for coding and tech events that aren't hackathons (kept only in person, in India). */
const TECH_TERMS = ['devfest', 'gdg', 'developer', 'ai', 'tech'];
const PAGE_SIZE = 50;

/**
 * Luma's search also returns meetups and workshops near the point; only hackathon-type
 * titles are kept ("… Hackathon", "Buildathon", "Build Day", "AI Challenge", "Game Jam").
 */
const EVENT_TITLE = new RegExp(
  `${HACKATHON_WORDS.source}|\\b(build ?(day|night|sprint|weekend|week|fest)|(ai|agent|engineering|coding|data|build|security|ctf) challenge|ctf\\b|bounty)`,
  'i'
);

/** Calls for helpers, watch parties and after-parties mention hackathons without being one. */
const NOT_AN_EVENT = /\b(call for|evangelists?|ambassadors?|volunteers?|mentors? wanted|judges? wanted|watch party|after ?party|demo day viewing)\b/i;

export const isLumaHackathon = (title: string) => EVENT_TITLE.test(title) && !NOT_AN_EVENT.test(title);
/** A DevFest, developer meetup, tech conference or coding workshop (not a hackathon). */
export const isLumaTechEvent = (title: string) => !isLumaHackathon(title) && !NOT_AN_EVENT.test(title) && isTechEventTitle(title);

const MODES: Record<string, CandidateData['mode']> = { offline: 'offline', online: 'online', hybrid: 'hybrid' };

/** One discover entry as a candidate, or null when it isn't a hackathon or tech event, or is in person abroad. */
export function lumaCandidate(entry: Obj): RawCandidate | null {
  const ev = isObj(entry.event) ? entry.event : null;
  if (!ev) return null;
  const title = cleanLine(str(ev.name), 140);
  const slug = str(ev.url, 120);
  if (!title || !slug || !/^[a-z0-9-]+$/i.test(slug)) return null;
  const tech = isLumaTechEvent(title);
  if (!tech && !isLumaHackathon(title)) return null;
  if (str(ev.visibility) && ev.visibility !== 'public') return null;

  const geo = isObj(ev.geo_address_info) ? ev.geo_address_info : {};
  const point = isObj(ev.coordinate) ? ev.coordinate : isObj(geo.place_coordinate) ? geo.place_coordinate : {};
  const mode = MODES[String(ev.location_type ?? '').toLowerCase()] ?? 'online';
  const inIndia = String(geo.country_code ?? '').toUpperCase() === 'IN' || /^india$/i.test(String(geo.country ?? ''));
  // In-person events abroad are rejected by the pipeline anyway; skip them here to save work.
  if (mode !== 'online' && !inIndia) return null;
  // Tech events only in person in India: Luma's online ones are an endless stream of webinars from anywhere.
  if (tech && mode === 'online') return null;

  const calendar = isObj(entry.calendar) ? entry.calendar : {};
  const hosts = arr(entry.hosts).filter(isObj);
  const ticket = isObj(entry.ticket_info) ? entry.ticket_info : {};
  const page = `https://lu.ma/${slug}`;
  const start = str(ev.start_at, 40);
  const end = str(ev.end_at, 40);
  const about = cleanLine(str(calendar.description_short), 400);

  const data: CandidateData = {
    title,
    type: tech ? 'tech-event' : undefined,
    organizer: cleanLine(str(calendar.name) ?? str(hosts[0]?.name), 140) || undefined,
    mode,
    city: mode !== 'online' ? str(geo.city, 80) : undefined,
    region: mode !== 'online' ? str(geo.region, 80) : undefined,
    venue: mode !== 'online' ? cleanLine(str(geo.address), 200) || undefined : undefined,
    address: mode !== 'online' ? cleanLine(str(geo.full_address), 300) || undefined : undefined,
    country: mode === 'online' ? 'Global' : 'India',
    lat: mode !== 'online' ? num(point.latitude) : undefined,
    lng: mode !== 'online' ? num(point.longitude) : undefined,
    startDate: start,
    endDate: end,
    // Luma has no separate registration deadline: RSVPs stay open until the event starts.
    registrationDeadline: start,
    deadlineAssumed: true,
    timezone: str(ev.timezone, 60),
    isPaid: ticket.is_free === false,
    fee: ticket.is_free === true ? 0 : undefined,
    imageUrl: firstImage(ev.cover_url, ev.social_image_url),
    logoUrl: firstImage(calendar.avatar_url),
    registrationUrl: page,
    interest: num(entry.guest_count),
  };
  return { externalId: str(ev.api_id, 60), url: page, title, text: [title, about].filter(Boolean).join('\n\n'), data, imageUrls: data.imageUrl ? [data.imageUrl] : [] };
}

/** Cities to search: every catalog city (they cover India's main tech hubs), most active first. */
function lumaCities(config: Record<string, unknown>): City[] {
  const max = Math.max(1, Math.min(CITIES.length, Number(config.cities) || CITIES.length));
  return CITIES.slice(0, max);
}

export const luma: Connector = {
  slug: 'luma',
  name: 'Luma',
  kind: 'events',
  defaultSchedule: '0 2,14 * * *',
  description: 'Hackathons, buildathons and AI challenges on Luma near every Indian tech city, plus in-person DevFests, GDG and AI meetups and developer conferences as tech events (public discover API: venue, IST times, cover, RSVP count).',
  trust: 0.85,
  extract: 'missing',
  async fetch(ctx: ConnectorContext): Promise<RawCandidate[]> {
    ctx.http.setHostDelay('api.lu.ma', 1000);
    const out = new Map<string, RawCandidate>();
    const cities = lumaCities(ctx.source.config);
    let asked = 0;
    let failed = 0;
    const terms = ctx.source.config.techEvents === false ? TERMS : [...TERMS, ...TECH_TERMS];
    for (const city of cities) {
      for (const term of terms) {
        if (out.size >= ctx.limit) break;
        asked++;
        ctx.progress?.(`Luma: ${city.name} · ${term}`);
        const q = new URLSearchParams({ pagination_limit: String(PAGE_SIZE), query: term, latitude: String(city.lat), longitude: String(city.lng) });
        try {
          const json = await ctx.http.fetchJson<{ entries?: unknown[] }>(`${API}?${q}`, { retries: 1 });
          for (const entry of arr(json?.entries).filter(isObj)) {
            const c = lumaCandidate(entry);
            if (c && !out.has(c.url)) out.set(c.url, c);
          }
        } catch (err) {
          failed++;
          ctx.warn(`luma: ${city.name} "${term}" failed (${errorMessage(err)})`);
          // A host that refuses every request (blocked, down) won't answer the next city either.
          if (failed >= 3 && failed === asked) throw err;
        }
      }
    }
    const techCount = [...out.values()].filter((c) => c.data.type === 'tech-event').length;
    ctx.log(`luma: ${out.size - techCount} hackathons and ${techCount} tech events from ${asked} searches across ${cities.length} cities`);
    return [...out.values()].slice(0, ctx.limit);
  },
};


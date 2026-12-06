import * as cheerio from 'cheerio';
import { errorMessage } from '../errors';
import { parseDate } from '../dates';
import { modeFromText } from '../pipeline/normalize';
import { cleanLine } from '../text';
import type { CandidateData, Connector, ConnectorContext, RawCandidate } from '../types';
import { datesFromText, leadCity } from './leads';
import { arr, firstImage, int, isObj, num, str, type Obj } from './util';

// Hack2skill runs many of India's biggest company and government hackathons (Google's
// Solution Challenge and Gen AI programmes, AMD Slingshot, NABARD, ISRO's Bharatiya
// Antariksh Hackathon). Its site lists them through a public API (robots.txt allows /
// and /event/) with the registration window, mode, team size, fee and banner. Event
// dates are not in the list. The event pages render only in the browser, so detail()
// reads the JSON those pages load (`/api/v1/event/<slug>/event-details`: submission
// window plus the page's sections, including "Timeline"), and falls back to the page
// text for organizer domains.

const LIST = 'https://hack2skill.com/api/v1/innovator/public/event/list?page=1&records=100';

const MODES: Record<string, CandidateData['mode']> = { VIRTUAL: 'online', ONLINE: 'online', IN_PERSON: 'offline', OFFLINE: 'offline', HYBRID: 'hybrid' };

const tagValue = (tags: Obj, key: string): Obj => (isObj(tags[key]) ? (tags[key] as Obj) : {});

/** The public event page: the organizer's custom domain when set, else hack2skill.com/event/<slug>. */
export function hack2skillPage(e: Obj): string | undefined {
  const custom = str(e.customEventUrl, 300);
  if (custom && /^https:\/\//i.test(custom)) return custom;
  const slug = str(e.eventUrl, 120);
  return slug && /^[a-z0-9-]+$/i.test(slug) ? `https://hack2skill.com/event/${slug}` : undefined;
}

/** One event from the list API, or null when registration has closed or it isn't public. */
export function hack2skillCandidate(e: Obj, now: Date): RawCandidate | null {
  const title = cleanLine(str(e.title), 140);
  const page = hack2skillPage(e);
  if (!title || !page) return null;
  if (str(e.status) && e.status !== 'APPROVED') return null;
  const regEnd = str(e.registrationEnd, 40);
  if (!regEnd || Date.parse(regEnd) < now.getTime()) return null;

  const tags = isObj(e.tags) ? e.tags : {};
  const mode = MODES[String(tagValue(tags, 'mode').value ?? '').toUpperCase()];
  const team = tagValue(tags, 'teamSize');
  const ticket = String(tagValue(tags, 'ticket').value ?? '').toUpperCase();
  const data: CandidateData = {
    title,
    organizer: 'Hack2skill',
    mode,
    country: mode === 'online' ? 'India' : undefined,
    registrationDeadline: regEnd,
    teamMin: int(team.min, 1, 50),
    teamMax: int(team.max, 1, 50),
    fee: ticket === 'FREE' ? 0 : undefined,
    isPaid: ticket === 'PAID' ? true : ticket === 'FREE' ? false : undefined,
    imageUrl: firstImage(e.thumbnail),
    registrationUrl: page,
    interest: num(tagValue(tags, 'registrations').value),
  };
  return { externalId: str(e._id, 40), url: page, title, text: title, data, imageUrls: data.imageUrl ? [data.imageUrl] : [] };
}

const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
const DAY_MONTH = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH},?(?:\\s+(20\\d\\d))?`, 'gi');
const SECTION = /\b(key dates|timeline|important dates)\b/gi;

/**
 * The event's span from its "Key dates" / "Timeline" section: the earliest phase to the
 * latest one ("Hackathon Launch 6 Nov 2026 … Prototype Evaluations 7 Dec - 13 Dec 2026"),
 * like a Devpost submission period. Result and winner announcements don't count. The page
 * links "Key dates" in its menu too, so the section used is the first one with a date in it.
 * Without a timeline, the first date or range in the text is used.
 */
export function hack2skillDates(text: string, now: Date): { start?: Date; end?: Date } {
  const flat = text.replace(/\s+/g, ' ').replace(/&amp;/g, '&');
  let section: string | undefined;
  for (const m of flat.matchAll(SECTION)) {
    const after = flat.slice(m.index!, m.index! + 1600);
    if (new RegExp(DAY_MONTH.source, 'i').test(after.slice(0, 250))) {
      section = after;
      break;
    }
  }
  if (!section) {
    const found = datesFromText(flat.slice(0, 8000).replace(/[^.·|]*\b(regist\w*|sign ?up|apply)\b[^.·|]*/gi, ' '), now);
    return { start: found.start, end: found.end };
  }
  const matches = [...section.matchAll(DAY_MONTH)];
  // Each date's label is the text since the previous date ("Results", "Prototype Evaluations 7 Dec -").
  const hits = matches.map((m, i) => {
    const prevEnd = i ? matches[i - 1].index! + matches[i - 1][0].length : Math.max(0, m.index! - 80);
    return { day: m[1], month: m[2], year: m[3], before: section!.slice(prevEnd, m.index!) };
  });
  const starts: Date[] = [];
  const ends: Date[] = [];
  hits.forEach((h, i) => {
    if (/\b(results?|winners?|felicitation|award ceremony)\b/i.test(h.before)) return;
    // "6 Nov - 3 Dec 2026": a date without a year takes the next stated one.
    const year = h.year ?? hits.slice(i + 1).find((x) => x.year)?.year ?? String(now.getUTCFullYear());
    const label = `${h.day} ${h.month} ${year}`;
    const start = parseDate(label, { kind: 'start', now });
    const end = parseDate(label, { kind: 'end', now });
    if (start && end) starts.push(start), ends.push(end);
  });
  if (!starts.length) return {};
  return { start: new Date(Math.min(...starts.map(Number))), end: new Date(Math.max(...ends.map(Number))) };
}

/** The hack2skill.com event slug of a page address, or undefined for an organizer's own domain. */
export function hack2skillSlug(pageUrl: string): string | undefined {
  try {
    const u = new URL(pageUrl);
    if (!/^(www\.)?hack2skill\.com$/i.test(u.hostname)) return undefined;
    const m = u.pathname.match(/^\/event\/([a-z0-9-]+)\/?$/i);
    return m && m[1].toLowerCase() !== 'preview' ? m[1] : undefined;
  } catch {
    return undefined;
  }
}

/** Plain text of every section on the event page (About, Prize, Timeline …), styles and scripts left out. */
export function hack2skillSectionText(details: Obj): string {
  const parts: string[] = [];
  for (const section of arr(details.sections).filter(isObj)) {
    const title = str(section.title, 120);
    if (title) parts.push(title);
    for (const cat of arr(section.category).filter(isObj)) {
      for (const item of arr(cat.data).filter(isObj)) {
        const html = typeof item.description === 'string' ? item.description : '';
        if (!html) continue;
        const $ = cheerio.load(html);
        $('style, script, link, noscript').remove();
        // Block elements end with a space, so "Bengaluru</p><p>Results" stays two words.
        $('p, div, li, br, tr, td, th, h1, h2, h3, h4, h5, h6, section').after(' ');
        const text = $.root().text().replace(/\s+/g, ' ').trim();
        if (text) parts.push(text);
      }
    }
  }
  return parts.join('\n').slice(0, 30_000);
}

/**
 * Dates and text from the event-details JSON. The submission window is the event's span
 * (like Devpost); a "Timeline" section that runs later (a finale, prototype round) extends it.
 */
export function hack2skillFromDetails(details: Obj, now: Date): { start?: Date; end?: Date; text: string; mode?: CandidateData['mode'] } {
  const text = hack2skillSectionText(details);
  const subStart = str(details.submissionStart, 40);
  const subEnd = str(details.submissionEnd, 40);
  let start = subStart && !Number.isNaN(Date.parse(subStart)) ? new Date(subStart) : undefined;
  let end = subEnd && !Number.isNaN(Date.parse(subEnd)) ? new Date(subEnd) : undefined;
  const timeline = hack2skillDates(text, now);
  if (timeline.end && (!end || timeline.end > end)) end = timeline.end;
  if (!start && timeline.start) start = timeline.start;
  if (start && end && end < start) end = start;
  const tags = isObj(details.tags) ? details.tags : {};
  const mode = MODES[String(tagValue(tags, 'mode').value ?? '').toUpperCase()];
  return { start, end, text, mode };
}

/**
 * Hack2skill slug per list entry id, filled by fetch(). Events on an organizer's own domain
 * (promptwars.in) still have their dates in Hack2skill's event-details JSON under this slug.
 */
const slugById = new Map<string, string>();

export const hack2skill: Connector = {
  slug: 'hack2skill',
  name: 'Hack2skill',
  kind: 'platform',
  defaultSchedule: '0 2,14 * * *',
  description: 'Company and government hackathons on Hack2skill (public event API, plus the dates on each event page).',
  trust: 0.85,
  extract: 'missing',
  async fetch(ctx: ConnectorContext): Promise<RawCandidate[]> {
    const json = await ctx.http.fetchJson<{ data?: { flagshipEvents?: unknown[]; communityEvents?: unknown[] } }>(LIST, { retries: 1 });
    const all = [...arr(json?.data?.flagshipEvents), ...arr(json?.data?.communityEvents)].filter(isObj);
    const out: RawCandidate[] = [];
    for (const e of all) {
      const c = hack2skillCandidate(e, ctx.now);
      const slug = str(e.eventUrl, 120);
      if (c?.externalId && slug && /^[a-z0-9-]+$/i.test(slug)) slugById.set(c.externalId, slug);
      if (c && !out.some((o) => o.url === c.url)) out.push(c);
      if (out.length >= ctx.limit) break;
    }
    ctx.log(`hack2skill: ${out.length} open of ${all.length} listed`);
    return out;
  },
  async detail(c: RawCandidate, ctx: ConnectorContext): Promise<RawCandidate> {
    const slug = hack2skillSlug(c.url) ?? (c.externalId ? slugById.get(c.externalId) : undefined);
    if (slug) {
      try {
        const json = await ctx.http.fetchJson<{ data?: unknown }>(`https://hack2skill.com/api/v1/event/${encodeURIComponent(slug)}/event-details`, { retries: 1, timeoutMs: 20_000 });
        if (isObj(json?.data)) {
          const { start, end, text, mode } = hack2skillFromDetails(json.data, ctx.now);
          if (start && end) {
            const finalMode = c.data.mode ?? mode ?? modeFromText(text);
            const city = finalMode && finalMode !== 'online' ? leadCity(`${c.title}\n${text.slice(0, 6000)}`) : undefined;
            const data: CandidateData = {
              ...c.data,
              mode: finalMode,
              startDate: start.toISOString(),
              endDate: end.toISOString(),
              city: c.data.city ?? city,
              country: c.data.country ?? (city || finalMode === 'online' ? 'India' : undefined),
              imageUrl: c.data.imageUrl ?? firstImage(json.data.logo),
            };
            return { ...c, text: [c.title, text].join('\n\n'), data, imageUrls: data.imageUrl ? [data.imageUrl] : c.imageUrls };
          }
        }
      } catch (err) {
        ctx.log(`hack2skill: event details for ${slug}: ${errorMessage(err)}; reading the page instead`);
      }
    }
    try {
      const page = await ctx.http.fetchHtml(c.url, { timeoutMs: 20_000 });
      const text = page.text.slice(0, 30_000);
      const { start, end } = hack2skillDates(text, ctx.now);
      const city = c.data.mode && c.data.mode !== 'online' ? leadCity(`${c.title}\n${text.slice(0, 6000)}`) : undefined;
      const data: CandidateData = {
        ...c.data,
        mode: c.data.mode ?? modeFromText(text),
        startDate: start?.toISOString() ?? c.data.startDate,
        endDate: end?.toISOString() ?? c.data.endDate,
        city: c.data.city ?? city,
        country: c.data.country ?? (city ? 'India' : undefined),
        imageUrl: c.data.imageUrl ?? firstImage(page.meta.image),
      };
      return { ...c, text: [c.title, page.meta.description ?? '', text].join('\n\n'), data, imageUrls: data.imageUrl ? [data.imageUrl] : c.imageUrls };
    } catch (err) {
      ctx.log(`hack2skill: ${c.url}: ${errorMessage(err)}`);
      return c;
    }
  },
};

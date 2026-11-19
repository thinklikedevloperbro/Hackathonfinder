import { cleanLine } from '../text';
import type { CandidateData, Connector, ConnectorContext, RawCandidate } from '../types';
import { arr, firstImage, isObj, num, str, url, type Obj } from './util';

// Hack Club's public hackathon directory (hackathons.hackclub.com), a JSON API of
// upcoming student hackathons worldwide. In-person events abroad can't be attended
// from India, so only online ones and those in India are kept.

const API = 'https://hackathons.hackclub.com/api/events/upcoming';

export function hackclubCandidate(e: Obj): RawCandidate | null {
  const title = cleanLine(str(e.name), 140);
  const site = url(e.website);
  if (!title || !site) return null;
  const mode: CandidateData['mode'] = e.virtual === true ? 'online' : e.hybrid === true ? 'hybrid' : 'offline';
  const inIndia = String(e.countryCode ?? '').toUpperCase() === 'IN';
  if (mode !== 'online' && !inIndia) return null;
  const start = str(e.start, 40);
  const data: CandidateData = {
    title,
    mode,
    city: mode !== 'online' ? str(e.city, 80) : undefined,
    region: mode !== 'online' ? str(e.state, 80) : undefined,
    country: mode === 'online' ? 'Global' : 'India',
    lat: mode !== 'online' ? num(e.latitude) : undefined,
    lng: mode !== 'online' ? num(e.longitude) : undefined,
    startDate: start,
    endDate: str(e.end, 40),
    registrationDeadline: start,
    deadlineAssumed: true,
    eligibility: ['students'],
    imageUrl: firstImage(e.banner),
    logoUrl: firstImage(e.logo),
    registrationUrl: site,
  };
  return { externalId: str(e.id, 40), url: site, title, text: title, data, imageUrls: data.imageUrl ? [data.imageUrl] : [] };
}

export const hackclub: Connector = {
  slug: 'hackclub',
  name: 'Hack Club',
  kind: 'platform',
  defaultSchedule: '0 2,14 * * *',
  description: 'Student hackathons from the Hack Club directory (public JSON API); online ones and those in India.',
  trust: 0.8,
  extract: 'missing',
  async fetch(ctx: ConnectorContext): Promise<RawCandidate[]> {
    const json = await ctx.http.fetchJson<unknown[]>(API, { retries: 1 });
    const all = arr(json).filter(isObj);
    const out: RawCandidate[] = [];
    for (const e of all) {
      const c = hackclubCandidate(e);
      if (c) out.push(c);
      if (out.length >= ctx.limit) break;
    }
    ctx.log(`hackclub: ${out.length} online or in India of ${all.length} upcoming`);
    return out;
  },
};

import { describe, expect, it } from 'vitest';
import { hack2skill, hack2skillCandidate, hack2skillDates, hack2skillFromDetails, hack2skillPage, hack2skillSlug } from '../src/connectors/hack2skill';
import { hackclubCandidate } from '../src/connectors/hackclub';
import { isLumaHackathon, lumaCandidate } from '../src/connectors/luma';
import { socialQueries, socialTitle, NETWORKS } from '../src/connectors/social';
import { parseSerper, parseYou, plainQuery, searchProvider } from '../src/search';
import { CITIES } from '@hackathonfinder/shared';
import { fakeHttp, json } from './helpers';

const NOW = new Date('2026-11-19T12:00:00+05:30');

describe('Serper and provider failover', () => {
  it('reads You.com results with the page date leading the snippet', () => {
    const r = parseYou({ results: { web: [{ url: 'https://www.linkedin.com/posts/x_hackathon-activity-1', title: 'HackX', description: 'Register by 5 Dec', snippets: ['Pune, 12 Dec'], page_age: '2026-11-30T10:00:00', thumbnail_url: 'https://img.example/t.jpg' }, { title: 'no url' }] } });
    expect(r).toEqual([{ url: 'https://www.linkedin.com/posts/x_hackathon-activity-1', title: 'HackX', snippet: '30 Nov 2026 — Register by 5 Dec … Pune, 12 Dec', image: 'https://img.example/t.jpg' }]);
  });

  it('asks You.com again without the past-month filter when it finds nothing (undated Instagram posts)', async () => {
    const urls: string[] = [];
    const http = fakeHttp({
      'https://ydc-index.io/v1/search': (url) => {
        urls.push(url);
        return json({ results: { web: url.includes('freshness=month') ? [] : [{ url: 'https://www.instagram.com/p/abc/', title: 'Hack' }] } });
      },
    });
    const provider = searchProvider(http, { YOU_API_KEY: 'y' } as NodeJS.ProcessEnv);
    expect((await provider.search('site:instagram.com hackathon', { recent: true })).map((r) => r.url)).toEqual(['https://www.instagram.com/p/abc/']);
    expect(urls.length).toBe(2);
  });

  it('moves from Serper to You.com when Serper runs out of credits', async () => {
    const http = fakeHttp({
      'https://google.serper.dev/search': () => json({ message: 'Not enough credits' }, 402),
      'https://ydc-index.io/v1/search': (url) => {
        expect(url).toContain('country=IN');
        return json({ results: { web: [{ url: 'https://y.example/hack', title: 'Hack', description: 'D' }] } });
      },
    });
    const provider = searchProvider(http, { SERPER_API_KEY: 'k', YOU_API_KEY: 'y' } as NodeJS.ProcessEnv);
    expect((await provider.search('hackathon pune'))[0].url).toBe('https://y.example/hack');
    expect(provider.id).toBe('you');
  });

  it('reads Serper results and keeps the date Google shows', () => {
    const r = parseSerper({ organic: [{ link: 'https://www.linkedin.com/posts/x_hackathon-activity-1', title: 'HackX 2026', snippet: 'Register by 5 Dec', date: '3 days ago' }] });
    expect(r).toEqual([{ url: 'https://www.linkedin.com/posts/x_hackathon-activity-1', title: 'HackX 2026', snippet: '3 days ago — Register by 5 Dec', image: undefined }]);
  });

  it('moves to the next provider when one runs out of credits, and stays there for the run', async () => {
    const http = fakeHttp({
      'https://google.serper.dev/search': () => json({ message: 'Not enough credits' }, 402),
      'https://api.search.brave.com/': () => json({ web: { results: [{ url: 'https://b.example/hack', title: 'Hack', description: 'D' }] } }),
    });
    const provider = searchProvider(http, { SERPER_API_KEY: 'k', BRAVE_SEARCH_API_KEY: 'b' } as NodeJS.ProcessEnv);
    expect((await provider.search('hackathon pune'))[0].url).toBe('https://b.example/hack');
    await provider.search('hackathon mumbai');
    expect(http.calls.filter((c) => c.includes('serper')).length).toBe(1);
    expect(provider.id).toBe('brave');
  });

  it('sends Serper a POST with India as the location and past-month freshness for posts', async () => {
    let body: Record<string, unknown> = {};
    const http = fakeHttp({
      'https://google.serper.dev/search': (_u, init) => {
        body = JSON.parse(String(init?.body));
        return json({ organic: [] });
      },
    });
    await searchProvider(http, { SERPER_API_KEY: 'k' } as NodeJS.ProcessEnv).search('site:instagram.com hackathon', { recent: true });
    expect(body).toMatchObject({ q: 'site:instagram.com hackathon', gl: 'in', tbs: 'qdr:m' });
  });

  it('rewrites operators in plain words for the free plan', () => {
    expect(plainQuery('site:linkedin.com/posts hackathon Pune 2026')).toBe('linkedin posts hackathon Pune 2026');
    expect(plainQuery('site:instagram.com/p hackathon register 2026 India')).toBe('instagram hackathon register 2026 India');
    expect(plainQuery('site:facebook.com/events hackathon college 2026')).toBe('facebook events hackathon college 2026');
    expect(plainQuery('site:linkedin.com/posts "hackathon" "register" college 2026')).toBe('linkedin posts hackathon register college 2026');
    expect(plainQuery('site:hack2skill.com hackathon 2026')).toBe('hack2skill hackathon 2026');
  });

  it('after a free-plan refusal, retries once in plain words and sends plain words for the rest of the run', async () => {
    const sent: string[] = [];
    const http = fakeHttp({
      'https://google.serper.dev/search': (_u, init) => {
        const q = String(JSON.parse(String(init?.body)).q);
        sent.push(q);
        return q.includes('site:') ? json({ message: 'Query pattern not allowed for free accounts.' }, 400) : json({ organic: [{ link: 'https://www.linkedin.com/posts/a', title: 'T', snippet: 'S' }] });
      },
    });
    const provider = searchProvider(http, { SERPER_API_KEY: 'k' } as NodeJS.ProcessEnv);
    expect(await provider.search('site:linkedin.com/posts hackathon Pune')).toHaveLength(1);
    await provider.search('site:instagram.com hackathon Mumbai');
    expect(sent).toEqual(['site:linkedin.com/posts hackathon Pune', 'linkedin posts hackathon Pune', 'instagram hackathon Mumbai']);
  });

  it('asks more query shapes per network with an official API, and only posts are limited to the past month', () => {
    const cities = CITIES.slice(0, 2);
    const short = socialQueries(NETWORKS.linkedin, NOW, cities);
    const deep = socialQueries(NETWORKS.linkedin, NOW, cities, true);
    expect(deep.length).toBeGreaterThan(short.length);
    expect(deep.find((q) => q.query.startsWith('site:linkedin.com/events'))?.recent).toBe(false);
    expect(deep.find((q) => q.query.startsWith('site:linkedin.com/posts'))?.recent).toBe(true);
  });
});

const lumaEntry = (over: Record<string, unknown> = {}, geo: Record<string, unknown> = { city: 'Bengaluru', region: 'Karnataka', country: 'India', country_code: 'IN', address: 'Zostel Plus Whitefield', full_address: 'Zostel Plus, Whitefield, Bengaluru 560066, India' }) => ({
  event: {
    api_id: 'evt-1',
    name: 'AI Tools that Earn: a hackathon by Apify',
    url: 'apify-yc12',
    start_at: '2026-11-22T02:30:00.000Z',
    end_at: '2026-11-22T12:30:00.000Z',
    timezone: 'Asia/Kolkata',
    location_type: 'offline',
    visibility: 'public',
    cover_url: 'https://images.lumacdn.com/uploads/cover.png',
    coordinate: { latitude: 12.97, longitude: 77.74 },
    geo_address_info: geo,
    ...over,
  },
  calendar: { name: 'Apify', avatar_url: 'https://images.lumacdn.com/avatar.png', description_short: 'Meetups with Apify' },
  ticket_info: { is_free: true },
  guest_count: 182,
});

describe('Luma', () => {
  it('turns a discover entry into a candidate with the venue point, IST zone and RSVP count', () => {
    const c = lumaCandidate(lumaEntry())!;
    expect(c.url).toBe('https://lu.ma/apify-yc12');
    expect(c.data).toMatchObject({ mode: 'offline', city: 'Bengaluru', lat: 12.97, lng: 77.74, fee: 0, organizer: 'Apify', interest: 182, deadlineAssumed: true, registrationDeadline: '2026-11-22T02:30:00.000Z' });
  });

  it('skips in-person events abroad, meetups and calls for helpers', () => {
    expect(lumaCandidate(lumaEntry({}, { city: 'San Francisco', country: 'United States', country_code: 'US' }))).toBeNull();
    expect(lumaCandidate(lumaEntry({ name: 'Notion Workshop BLR' }))).toBeNull();
    expect(isLumaHackathon('Diverion 2K27-Call for Hackathon Evangelists')).toBe(false);
    expect(isLumaHackathon('Gift-city Gandhinagar | Claude Code Build Day')).toBe(true);
  });

  it('keeps online events from anywhere', () => {
    expect(lumaCandidate(lumaEntry({ location_type: 'online' }, {}))?.data).toMatchObject({ mode: 'online', country: 'Global' });
  });

  it('keeps in-person DevFests, GDG and AI meetups in India as tech events, never online ones', () => {
    expect(lumaCandidate(lumaEntry({ name: 'DevFest Bengaluru 2026' }))?.data).toMatchObject({ type: 'tech-event', mode: 'offline', city: 'Bengaluru' });
    expect(lumaCandidate(lumaEntry({ name: 'GDG Cloud Bangalore: Build with AI' }))?.data.type).toBe('tech-event');
    expect(lumaCandidate(lumaEntry({ name: 'AI Meetup Whitefield' }))?.data.type).toBe('tech-event');
    // A hackathon stays a hackathon (the pipeline infers its exact type).
    expect(lumaCandidate(lumaEntry({ name: 'DevFest Hackathon 2026' }))?.data.type).toBeUndefined();
    expect(lumaCandidate(lumaEntry({ name: 'DevFest Bengaluru 2026', location_type: 'online' }, {}))).toBeNull();
    expect(lumaCandidate(lumaEntry({ name: 'Founders Mixer Bengaluru' }))).toBeNull();
  });
});

describe('Hack2skill', () => {
  const event = {
    _id: 'e1',
    eventUrl: 'buildwithgemini',
    title: 'Build with Google Gemini',
    status: 'APPROVED',
    thumbnail: 'https://storage.googleapis.com/h2s/banner.webp',
    registrationEnd: '2026-12-03T18:29:00.000Z',
    tags: { mode: { value: 'VIRTUAL' }, ticket: { value: 'FREE' }, teamSize: { min: 1, max: 4 }, registrations: { value: 2668 } },
  };

  it('reads the list entry: page, mode, team size, fee, deadline and registrations', () => {
    const c = hack2skillCandidate(event, NOW)!;
    expect(c.url).toBe('https://hack2skill.com/event/buildwithgemini');
    expect(c.data).toMatchObject({ mode: 'online', teamMin: 1, teamMax: 4, fee: 0, interest: 2668, registrationDeadline: '2026-12-03T18:29:00.000Z' });
  });

  it('drops events whose registration has closed, and prefers the organizer’s own page', () => {
    expect(hack2skillCandidate({ ...event, registrationEnd: '2026-11-01T00:00:00Z' }, NOW)).toBeNull();
    expect(hack2skillPage({ ...event, customEventUrl: 'https://promptwars.in/promptwars.html' })).toBe('https://promptwars.in/promptwars.html');
  });

  it('spans the key-dates timeline from the first phase to the last, ignoring results and the menu link', () => {
    const text =
      'Key dates Prizes FAQ About the programme. Timeline Key Dates Hackathon Launch 6 Nov 2026 Registrations Phase 6 Nov - 3 Dec 2026 Prototype Submission Evaluations 7 Dec - 13 Dec 2026 Results 20 Dec 2026';
    const { start, end } = hack2skillDates(text, NOW);
    expect(start?.toISOString()).toBe('2026-11-06T03:30:00.000Z');
    expect(end?.toISOString()).toBe('2026-12-13T12:30:00.000Z');
  });

  it('finds the hack2skill.com slug, ignoring tracking parameters and organizer domains', () => {
    expect(hack2skillSlug('https://hack2skill.com/event/innodata?utm_source=hack2skill&sectionid=1')).toBe('innodata');
    expect(hack2skillSlug('https://hack2skill.com/event/watchface2026/?utm_source=x')).toBe('watchface2026');
    expect(hack2skillSlug('https://promptwars.in/promptwars.html')).toBeUndefined();
    expect(hack2skillSlug('https://hack2skill.com/event/preview/')).toBeUndefined();
  });

  it('reads dates from the event-details JSON: submission window, extended by a later timeline phase', () => {
    const details = {
      submissionStart: '2026-11-10T10:36:00.000Z',
      submissionEnd: '2026-12-06T18:25:00.000Z',
      tags: { mode: { value: 'HYBRID' } },
      sections: [
        { title: 'Timeline', category: [{ data: [{ description: '<style>.x{color:red}</style><p>Grand Finale 18 Dec 2026, Bengaluru</p><p>Results 30 Dec 2026</p>' }] }] },
      ],
    };
    const r = hack2skillFromDetails(details, NOW);
    expect(r.start?.toISOString()).toBe('2026-11-10T10:36:00.000Z');
    expect(r.end?.toISOString()).toBe('2026-12-18T12:30:00.000Z');
    expect(r.mode).toBe('hybrid');
    expect(r.text).toContain('Grand Finale 18 Dec 2026');
    expect(r.text).not.toContain('color:red');
  });

  it('detail() uses the event-details API for hack2skill.com pages', async () => {
    const http = fakeHttp({
      'https://hack2skill.com/api/v1/event/innodata/event-details': () =>
        json({ success: true, data: { submissionStart: '2026-11-10T10:36:00.000Z', submissionEnd: '2026-12-06T18:25:00.000Z', sections: [] } }),
    });
    const c = hack2skillCandidate({ ...event, eventUrl: 'innodata', title: 'Innodata AI Hackathon' }, NOW)!;
    const ctx = { http, now: NOW, limit: 10, log: () => {}, warn: () => {} } as unknown as Parameters<NonNullable<typeof hack2skill.detail>>[1];
    const d = await hack2skill.detail!(c, ctx);
    expect(d.data.startDate).toBe('2026-11-10T10:36:00.000Z');
    expect(d.data.endDate).toBe('2026-12-06T18:25:00.000Z');
    expect(http.calls.some((u) => u.includes('/event-details'))).toBe(true);
  });
});

describe('Hack Club', () => {
  const base = { id: 'h1', name: 'EvoHacks II', website: 'https://evohacks.org', start: '2026-11-21T17:00:00.000Z', end: '2026-11-22T17:00:00.000Z', banner: 'https://dash.hackathons.hackclub.com/b.png' };
  it('keeps online events and those in India, and skips in-person events abroad', () => {
    expect(hackclubCandidate({ ...base, virtual: true })?.data).toMatchObject({ mode: 'online', eligibility: ['students'] });
    expect(hackclubCandidate({ ...base, virtual: false, countryCode: 'US', city: 'San Jose' })).toBeNull();
    expect(hackclubCandidate({ ...base, virtual: false, countryCode: 'IN', city: 'Pune' })?.data).toMatchObject({ mode: 'offline', city: 'Pune', country: 'India' });
  });
});

describe('social post titles', () => {
  it('names the event from the post when the result title is only the poster', () => {
    expect(socialTitle("Vijay Prajapati's Post", 'Excited to share that HackHyd 4.0 Hackathon is here. Register by 30 Nov.')).toMatch(/HackHyd 4.0 Hackathon/);
    expect(socialTitle('Hackathons & Internships (@opxhub) · November 17, 2026', 'Follow us for updates')).toBe('');
    expect(socialTitle('HACK WITH HYDERABAD 4.0 IS HERE! - Instagram', '')).toMatch(/HACK WITH HYDERABAD 4\.0/);
  });
});

describe('Google Developer Groups', () => {
  const base = 'https://gdg.community.dev/events/details/';
  it('keeps events of chapters in India, named after the chapter', async () => {
    const { gdgListCandidate, chapterName, isIndianChapter } = await import('../src/connectors/gdg');
    expect(isIndianChapter('google-gdg-pune')).toBe(true);
    expect(isIndianChapter('google-gdg-cloud-bengaluru')).toBe(true);
    expect(isIndianChapter('google-gdg-on-campus-vidyavardhinis-college-of-engineering-and-technology-vasai-india')).toBe(true);
    expect(isIndianChapter('google-gdg-sydney')).toBe(false);
    expect(isIndianChapter('google-gdg-on-campus-university-of-washington-seattle-united-states')).toBe(false);
    expect(chapterName('google-gdg-cloud-bengaluru')).toBe('GDG Cloud Bengaluru');
    const c = gdgListCandidate(`${base}google-gdg-gwalior-presents-devfest-gwalior-2026/`)!;
    expect(c).toMatchObject({ title: 'DevFest Gwalior', data: { organizer: 'GDG Gwalior', type: 'tech-event' } });
    expect(gdgListCandidate(`${base}google-gdg-sydney-presents-devfest-extended/`)).toBeNull();
  });

  it('reads the event page: dates, venue, banner; a tech event unless it is a hackathon', async () => {
    const { gdgApplyEvent, gdgListCandidate } = await import('../src/connectors/gdg');
    const ev = {
      '@type': 'Event',
      name: 'DevFest Gwalior 2026',
      startDate: '2026-12-26T09:00:00+05:30',
      endDate: '2026-12-26T18:00:00+05:30',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'Place', name: 'ITM University', address: { '@type': 'PostalAddress', addressLocality: 'Gwalior', addressRegion: 'Madhya Pradesh', addressCountry: 'IN' } },
      image: ['https://res.cloudinary.com/startup-grind/image/upload/v1/devfest.png'],
      offers: { '@type': 'Offer', url: 'https://forms.gle/abc' },
    };
    const c = gdgApplyEvent(gdgListCandidate(`${base}google-gdg-gwalior-presents-devfest-gwalior-2026/`)!, ev);
    expect(c.data).toMatchObject({
      title: 'DevFest Gwalior 2026',
      type: 'tech-event',
      mode: 'offline',
      city: 'Gwalior',
      country: 'India',
      organizer: 'GDG Gwalior',
      imageUrl: 'https://res.cloudinary.com/startup-grind/image/upload/v1/devfest.png',
      registrationUrl: `${base}google-gdg-gwalior-presents-devfest-gwalior-2026/`,
      registrationDeadline: '2026-12-26T09:00:00+05:30',
      deadlineAssumed: true,
    });
    const hack = gdgApplyEvent(gdgListCandidate(`${base}google-gdg-pune-presents-gdg-pune-hackathon/`)!, { ...ev, name: 'GDG Pune Hackathon 2026' });
    expect(hack.data.type).toBeUndefined();
    const online = gdgApplyEvent(gdgListCandidate(`${base}google-gdg-pune-presents-study-jam/`)!, { ...ev, name: 'Cloud Study Jam', eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode', location: { '@type': 'VirtualLocation', url: 'https://meet.example' } });
    expect(online.data).toMatchObject({ mode: 'online', country: 'India', type: 'tech-event' });
  });
});

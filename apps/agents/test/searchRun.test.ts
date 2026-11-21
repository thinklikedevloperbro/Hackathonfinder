import { describe, expect, it } from 'vitest';
import { eventDatesInText, labelledVenue, looksLikeListPage, venueCity } from '../src/connectors/leads';
import { fromPageText, isArticleUrl, labelledMode, web } from '../src/connectors/web';
import { eventToCandidate } from '../src/html';
import { linkedin, ownSocialQueries, NETWORKS } from '../src/connectors/social';
import { runScrape } from '../src/run';
import { cleanSearchQuery, searchRunPlan } from '../src/searchRun';
import type { Connector, ConnectorContext } from '../src/types';
import { fakeHttp, json } from './helpers';

const NOW = new Date('2026-11-21T12:00:00+05:30');
const ENV = { SERPER_API_KEY: 'k' } as NodeJS.ProcessEnv;

function ctx(http: ReturnType<typeof fakeHttp>, slug: string, config: Record<string, unknown>, logs: string[] = []): ConnectorContext {
  return { http, source: { slug, name: slug, config }, limit: Infinity, now: NOW, env: ENV, log: (l) => logs.push(l), warn: (l) => logs.push(`warn: ${l}`) };
}

describe('search plan', () => {
  it('adds "hackathon" when the query names no kind of event, and keeps event queries as typed', () => {
    expect(searchRunPlan({ query: '  top 100   trending ' }).query).toBe('top 100 trending hackathon');
    expect(searchRunPlan({ query: 'ideathon Pune December' }).query).toBe('ideathon Pune December');
    expect(searchRunPlan({ query: 'DevFest Mumbai 2026' }).query).toBe('DevFest Mumbai 2026');
  });

  it('turns a result count into search pages of 20 and searches only where asked', () => {
    const plan = searchRunPlan({ query: 'hackathon Bengaluru', where: ['linkedin', 'web', 'myspace'], results: 100 });
    expect(plan.sources).toEqual(['web', 'linkedin']);
    expect(plan.pages).toBe(5);
    expect(plan.config.web).toMatchObject({ queriesOnly: true, queries: ['hackathon Bengaluru'], searchPages: 5 });
    expect(plan.config.linkedin).toEqual({ queriesOnly: true, queries: ['hackathon Bengaluru'], searchPages: 5 });
    expect(searchRunPlan({ query: 'hackathon', results: 30 }).pages).toBe(2);
    expect(searchRunPlan({ query: 'hackathon', results: 5000 }).pages).toBe(5);
    expect(searchRunPlan({ query: 'hackathon' }).sources).toEqual(['web', 'linkedin', 'instagram', 'facebook']);
  });

  it('refuses empty or symbol-only queries', () => {
    expect(cleanSearchQuery('  !! ')).toBe('');
    expect(cleanSearchQuery(42)).toBe('');
    expect(() => searchRunPlan({ query: '?' })).toThrow(/two letters/);
    expect(() => searchRunPlan({ query: 'hackathon', where: ['myspace'] })).toThrow(/where to search/);
  });
});

describe('pages about hackathons in general', () => {
  it('are not taken for one event', () => {
    expect(looksLikeListPage("HackIndia - India's Largest Hackathon Platform")).toBe(true);
    expect(looksLikeListPage('Hackathon Starter Kit 2026: Copy This Tech Stack')).toBe(true);
    expect(looksLikeListPage('How to win a hackathon')).toBe(true);
    expect(looksLikeListPage('HackIndia AgentVerse 2026 AI Agents Hackathon')).toBe(false);
    expect(looksLikeListPage('National AgriTech Hackathon 2026')).toBe(false);
  });
});

describe('nationwide events and news pages', () => {
  // Internshala's own schema.org Event (trimmed): the only "place" is the country.
  const internshala = (description: string) => ({
    '@type': 'Event',
    name: "VYTRON'26",
    description,
    startDate: '2026-11-01',
    endDate: '2026-11-30',
    location: [{ '@type': 'Place', address: { '@type': 'PostalAddress', addressCountry: 'IN', addressLocality: 'India' } }],
  });

  it('reads a country-only place as nationwide: mode from the event’s own words, no city', () => {
    const c = eventToCandidate(internshala("Register for VYTRON'26, a national online hackathon by Droidecks for college students."), 'https://internshala.com/competitions/vytron26/');
    expect(c?.data).toMatchObject({ mode: 'online', country: 'India' });
    expect(c?.data.city).toBeUndefined();
    expect(c?.data.venue).toBeUndefined();
  });

  it('leaves the mode unknown when a nationwide event doesn’t say, instead of guessing in person', () => {
    expect(eventToCandidate(internshala('A hackathon for students across India.'), 'https://internshala.com/competitions/x/')?.data.mode).toBeUndefined();
  });

  it('still reads a real venue as in person', () => {
    const c = eventToCandidate(
      { '@type': 'Event', name: 'HackPune', startDate: '2026-12-12', location: { '@type': 'Place', name: 'COEP', address: { addressLocality: 'Pune', addressCountry: 'IN' } } },
      'https://college.example/hackpune'
    );
    expect(c?.data).toMatchObject({ mode: 'offline', city: 'Pune', venue: 'COEP' });
  });

  it('reads a mode the page states as a labelled field, not loose words', () => {
    // Text as Internshala's competition pages lay it out.
    expect(labelledMode('Sponsor:\nMathWorks\nCompetition Type:\nInternational Student Hackathon\nMode:\nOnline\nRegistration Fee:\nFree')).toBe('online');
    expect(labelledMode('Organizer: Google\nMode of Conduct: Online\nVenue: Online')).toBe('online');
    expect(labelledMode('Mode: Offline (on campus)')).toBe('offline');
    expect(labelledMode('Event Mode - Hybrid')).toBe('hybrid');
    expect(labelledMode('Venue: Online')).toBe('online');
    expect(labelledMode('VYTRON 2026 Apply Online. Login. Register')).toBeUndefined();
    expect(labelledMode('Dark mode: off')).toBeUndefined();
  });

  // Text as the page parser gives it for Internshala's KU Hackathon page (trimmed).
  const KU = [
    'Organizer: Kalinga University',
    ' Competition Type: National-Level Hackathon',
    ' Mode of Conduct: Hybrid (online/offline presentations)',
    ' Venue: Kalinga University, Naya Raipur, Chhattisgarh',
    ' Team Size: Maximum 2 students per team',
    ' Registration & PPT Submission Deadline: 30 November 2026',
    ' Shortlisted Teams Announcement: 10 December 2026',
    ' Hackathon: 18–19 February 2027',
  ].join('\n\n');

  it('reads the venue and its city from a labelled line', () => {
    expect(labelledVenue(KU)).toBe('Kalinga University, Naya Raipur, Chhattisgarh');
    expect(labelledVenue('Venue: R.V.R. & J.C. College of Engineering, Guntur, Andhra Pradesh Team Size: 3')).toBe('R.V.R. & J.C. College of Engineering, Guntur, Andhra Pradesh');
    expect(labelledVenue('Venue: Online\nTeam Size: 4')).toBeUndefined();
    expect(labelledVenue('Venue: To be announced')).toBeUndefined();
    expect(venueCity('R.V.R. & J.C. College of Engineering, Guntur, Andhra Pradesh')).toBe('Guntur');
    // A catalog city wins: Naya Raipur is listed under Raipur.
    expect(venueCity('Kalinga University, Naya Raipur, Chhattisgarh')).toBe('raipur');
    expect(venueCity('COEP Technological University, Shivajinagar, Pune - 411005')).toBe('pune');
    expect(venueCity('Main Auditorium, Block C')).toBeUndefined();
  });

  it('finds the hackathon’s own dates past labels that give none', () => {
    const d = eventDatesInText('KU Hackathon – Kalinga University. Hackathon and Expo: 23 December 2026', NOW);
    expect(d.start?.toISOString().slice(0, 10)).toBe('2026-12-23');
  });

  it('moves a nationwide event to its own dates when the data only had the application window', () => {
    const data = { title: 'KU Hackathon 2027', mode: 'hybrid' as const, country: 'India', startDate: '2026-09-24', endDate: '2026-11-30' };
    const out = fromPageText(data, KU, NOW);
    expect(out).toMatchObject({ venue: 'Kalinga University, Naya Raipur, Chhattisgarh', city: 'raipur', registrationDeadline: '2026-11-30' });
    expect(out.startDate?.slice(0, 10)).toBe('2027-02-18');
    expect(out.endDate?.slice(0, 10)).toBe('2027-02-19');
  });

  it('keeps the data’s dates when the text’s dates fall inside them, and leaves a real venue alone', () => {
    const data = { title: 'HackPune', mode: 'offline' as const, city: 'Pune', venue: 'COEP', startDate: '2026-12-12', endDate: '2026-12-14' };
    expect(fromPageText(data, 'Venue: Somewhere else, Mumbai\nHackathon: 13 December 2026', NOW)).toEqual({});
  });

  it('never reads a news, blog or press page as the event’s own page', () => {
    expect(isArticleUrl('https://hackindia.org/news/openai-supports-hackindia-agentverse-2026')).toBe(true);
    expect(isArticleUrl('https://college.ac.in/blog/our-hackathon-recap')).toBe(true);
    expect(isArticleUrl('https://hackindia.org/2026/13th-protocol-an-ai-hackathon-2026')).toBe(false);
    expect(isArticleUrl('https://newsapp.example/hackathon')).toBe(false);
  });
});

describe('web source with its own query', () => {
  it('sends only that query, pages through the results, skips sitemaps and reads the event pages', async () => {
    const sent: { q: string; page: number }[] = [];
    const eventPage = `<html><head><title>HackPune 2026</title></head><body><script type="application/ld+json">${JSON.stringify({
      '@type': 'Event',
      name: 'HackPune 2026 Hackathon',
      startDate: '2026-12-12T09:00:00+05:30',
      endDate: '2026-12-13T18:00:00+05:30',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'Place', name: 'COEP', address: { '@type': 'PostalAddress', addressLocality: 'Pune', addressCountry: 'IN' } },
    })}</script></body></html>`;
    const http = fakeHttp({
      'https://google.serper.dev/search': (_u, init) => {
        const body = JSON.parse(String(init?.body));
        sent.push({ q: body.q, page: body.page });
        if (body.page === 1)
          return json({
            organic: [
              { link: 'https://college.example/hackpune', title: 'HackPune 2026', snippet: '12-13 December 2026, Pune' },
              ...Array.from({ length: 19 }, (_, i) => ({ link: `https://other.example/page-${i}`, title: `Page ${i}`, snippet: 'Unrelated' })),
            ],
          });
        return json({ organic: [{ link: 'https://other.example/last', title: 'Last', snippet: 'Unrelated' }] });
      },
      'https://college.example/hackpune': () => new Response(eventPage, { headers: { 'content-type': 'text/html' } }),
    });
    const plan = searchRunPlan({ query: 'hackathon Pune December', where: ['web'], results: 60 });
    const out = await web.fetch(ctx(http, 'web', { ...web.defaultConfig, ...plan.config.web }));

    // Three pages were allowed; the second was short, so the search stopped there.
    expect(sent).toEqual([
      { q: 'hackathon Pune December', page: 1 },
      { q: 'hackathon Pune December', page: 2 },
    ]);
    expect(http.calls.some((c) => /sitemap|\/feed|rss/i.test(c))).toBe(false);
    expect(out.map((c) => c.title)).toEqual(['HackPune 2026 Hackathon']);
  });
});

describe('social sources with their own query', () => {
  it('puts the network in front of the query and asks posts for the past month', () => {
    expect(ownSocialQueries(NETWORKS.linkedin, ['top trending hackathon'])).toEqual([{ query: 'site:linkedin.com/posts top trending hackathon', recent: true }]);
    expect(ownSocialQueries(NETWORKS.facebook, ['hackathon pune'])).toEqual([{ query: 'site:facebook.com/events hackathon pune', recent: false }]);
  });

  it('searches LinkedIn for the query only, page by page, and turns posts into leads', async () => {
    const sent: { q: string; page: number; tbs?: string }[] = [];
    const post = (i: number) => ({
      link: `https://www.linkedin.com/posts/acme_hackx-activity-${1000 + i}`,
      title: `HackX ${i} 2026 hackathon in Pune`,
      snippet: `HackX ${i} 2026 hackathon on 12-13 December 2026 at COEP Pune. Register by 5 December.`,
    });
    const http = fakeHttp({
      'https://google.serper.dev/search': (_u, init) => {
        const body = JSON.parse(String(init?.body));
        sent.push({ q: body.q, page: body.page, tbs: body.tbs });
        return json({ organic: body.page === 1 ? Array.from({ length: 10 }, (_, i) => post(i)) : [post(99)] });
      },
    });
    const out = await linkedin.fetch(ctx(http, 'linkedin', { queriesOnly: true, queries: ['top trending hackathon'], searchPages: 3 }));
    expect(sent.map((s) => s.q)).toEqual(['site:linkedin.com/posts top trending hackathon', 'site:linkedin.com/posts top trending hackathon']);
    expect(sent.map((s) => s.page)).toEqual([1, 2]);
    expect(sent.every((s) => s.tbs === 'qdr:m')).toBe(true);
    expect(out).toHaveLength(11);
    expect(out[0].data.listingSource).toBe('linkedin');
  });
});

describe('run settings for one run', () => {
  it('lays the run’s settings over the saved ones without saving them', async () => {
    let seen: Record<string, unknown> = {};
    const probe: Connector = {
      slug: 'probe',
      name: 'Probe',
      kind: 'search',
      defaultSchedule: '0 2 * * *',
      description: 'test',
      trust: 0.5,
      extract: 'missing',
      defaultConfig: { deep: true, maxQueries: 48 },
      async fetch(c) {
        seen = c.source.config;
        return [];
      },
    };
    await runScrape({ connectors: [probe], sources: ['probe'], config: { probe: { queriesOnly: true, queries: ['x hackathon'] } }, useDb: false, dryRun: true, http: fakeHttp({}), env: {}, now: NOW });
    expect(seen).toEqual({ deep: true, maxQueries: 48, queriesOnly: true, queries: ['x hackathon'] });
  });
});

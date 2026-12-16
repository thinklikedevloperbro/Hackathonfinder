import test from 'node:test';
import assert from 'node:assert/strict';

import { CITIES } from '@hackathonfinder/shared';
import { calendarCopy, cityCopy, inPersonByCity, nearMeCopy } from './listingCopy';
import type { HackathonView } from './hackathons';
import { keywordsWithYear, seoYears, withYear } from './seo';

const event = (slug: string, over: Partial<HackathonView> = {}): HackathonView =>
  ({
    slug,
    title: `Event ${slug}`,
    type: 'hackathon',
    mode: 'offline',
    city: 'pune',
    themes: [],
    eligibility: ['students'],
    fee: 0,
    teamMin: 1,
    teamMax: 4,
    prizePool: 0,
    prizeCurrency: 'INR',
    beginnerFriendly: false,
    status: 'open',
    daysToDeadline: 5,
    registrationDeadline: '2026-12-20T00:00:00.000Z',
    startDate: '2026-12-27T00:00:00.000Z',
    endDate: '2026-12-28T00:00:00.000Z',
    addedAt: '2026-11-20T00:00:00.000Z',
    ...over,
  }) as unknown as HackathonView;

const city = (slug: string) => CITIES.find((c) => c.slug === slug)!;

test('titles carry one year until October, then the academic-style span into next year (India time)', () => {
  assert.deepEqual(seoYears(new Date('2026-06-15T00:00:00Z')), { label: '2026', years: [2026] });
  assert.deepEqual(seoYears(new Date('2026-12-16T00:00:00Z')), { label: '2026–27', years: [2026, 2027] });
  // 30 Sep 20:00 UTC is already 1 Oct in India.
  assert.equal(seoYears(new Date('2026-09-30T20:00:00Z')).label, '2026–27');
  assert.equal(seoYears(new Date('2027-01-02T00:00:00Z')).label, '2027');
  assert.equal(withYear('Online Hackathons {year}', new Date('2026-12-16T00:00:00Z')), 'Online Hackathons 2026–27');
  assert.deepEqual(keywordsWithYear(['free hackathons {year}', 'free hackathons'], new Date('2026-12-16T00:00:00Z')), [
    'free hackathons 2026',
    'free hackathons 2027',
    'free hackathons',
  ]);
});

test('city pages answer "upcoming hackathons in <city>" with real events, soonest deadline first', () => {
  const items = [
    event('late', { registrationDeadline: '2027-01-10T00:00:00.000Z' }),
    event('soon', { registrationDeadline: '2026-12-18T00:00:00.000Z' }),
    event('closed', { status: 'registration-closed', registrationDeadline: '2026-12-01T00:00:00.000Z' }),
    event('mumbai', { city: 'mumbai' }),
  ];
  const faq = cityCopy(city('pune'), items).faqs[0];
  assert.equal(faq.q, 'What are the upcoming hackathons in Pune?');
  assert.ok(faq.a.indexOf('Event soon') < faq.a.indexOf('Event late'), faq.a);
  assert.doesNotMatch(faq.a, /Event closed|Event mumbai/);
  assert.match(cityCopy(city('pune'), []).faqs[0].a, /No Pune events are open/);
});

test('city copy uses the names students search: Bangalore, Gurugram', () => {
  const blr = cityCopy(city('bengaluru'), [event('b', { city: 'bengaluru' })]);
  assert.match(blr.paragraphs[0], /Bengaluru \(Bangalore\)/);
  assert.match(cityCopy(city('delhi-ncr'), []).paragraphs[0], /Gurugram \(Gurgaon\)/);
});

test('near me: in-person counts per city, online events excluded, and an FAQ for each search', () => {
  const items = [event('a'), event('b'), event('c', { city: 'chennai' }), event('o', { mode: 'online', city: undefined })];
  assert.deepEqual(inPersonByCity(items).map((c) => [c.slug, c.count]), [['pune', 2], ['chennai', 1]]);
  const copy = nearMeCopy(items);
  assert.match(copy.paragraphs[0], /3 in-person hackathons are open across 2 cities/);
  assert.match(copy.paragraphs[0], /1 online event/);
  assert.ok(copy.faqs.some((f) => f.q === 'How do I find hackathons near me?'));
  assert.ok(copy.faqs.some((f) => /college students/.test(f.q)));
});

test('calendar copy counts this month and next in India time, and names the next deadlines', () => {
  const items = [
    event('dec'),
    event('jan', { startDate: '2027-01-15T00:00:00.000Z', registrationDeadline: '2027-01-05T00:00:00.000Z' }),
  ];
  const copy = calendarCopy(items, new Date('2026-12-16T00:00:00Z'));
  assert.match(copy.paragraphs[0], /^1 hackathon or event starts in December 2026 and 1 more in January 2027/);
  assert.match(copy.paragraphs[1], /Event dec .*Event jan/);
});

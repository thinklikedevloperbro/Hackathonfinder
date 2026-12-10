import test from 'node:test';
import assert from 'node:assert/strict';

import { DEFAULT_FILTERS, applyFilters, parseFilters, toQueryString } from './filters';
import type { HackathonView } from './hackathons';

const event = (slug: string, type: HackathonView['type']): HackathonView =>
  ({
    slug,
    title: slug,
    type,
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
    registrationDeadline: '2026-12-01T00:00:00.000Z',
    startDate: '2026-12-05T00:00:00.000Z',
    endDate: '2026-12-06T00:00:00.000Z',
    addedAt: '2026-11-20T00:00:00.000Z',
  }) as unknown as HackathonView;

const items = [event('hack', 'hackathon'), event('idea', 'ideathon'), event('devfest', 'tech-event')];

test('with no type chosen, only hackathon-style events show; tech events never leak in', () => {
  assert.deepEqual(applyFilters(items, DEFAULT_FILTERS).map((h) => h.slug).sort(), ['hack', 'idea']);
});

test('choosing "Tech event" shows tech events, alone or with other types', () => {
  assert.deepEqual(applyFilters(items, { ...DEFAULT_FILTERS, types: ['tech-event'] }).map((h) => h.slug), ['devfest']);
  assert.deepEqual(applyFilters(items, { ...DEFAULT_FILTERS, types: ['tech-event', 'hackathon'] }).map((h) => h.slug).sort(), ['devfest', 'hack']);
});

test('the tech-event type round-trips through the URL', () => {
  const f = parseFilters({ type: 'tech-event' });
  assert.deepEqual(f.types, ['tech-event']);
  assert.equal(toQueryString(f), '?type=tech-event');
});

test('default view keeps running and registration-closed events, and puts them after open ones', () => {
  const mk = (slug: string, status: HackathonView['status'], deadline: string) =>
    ({ ...event(slug, 'hackathon'), status, registrationDeadline: deadline }) as HackathonView;
  const list = [
    mk('done', 'completed', '2026-11-01T00:00:00.000Z'),
    mk('closed', 'registration-closed', '2026-11-30T00:00:00.000Z'),
    mk('running', 'in-progress', '2026-11-25T00:00:00.000Z'),
    mk('open', 'open', '2026-12-30T00:00:00.000Z'),
    mk('soon', 'closing-soon', '2026-12-08T00:00:00.000Z'),
  ];
  assert.deepEqual(applyFilters(list, DEFAULT_FILTERS).map((h) => h.slug), ['soon', 'open', 'running', 'closed']);
});

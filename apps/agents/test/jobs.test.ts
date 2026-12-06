import { describe, expect, it } from 'vitest';
import { istClock, runSiteJob, SITE_JOBS } from '../src/jobs';

describe('site jobs', () => {
  it('calls the cron route on the given base URL with the secret as a bearer token', async () => {
    const calls: { url: string; auth: string | null; method?: string }[] = [];
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      calls.push({ url, auth: new Headers(init?.headers).get('authorization'), method: init?.method });
      return new Response('{"ok":true,"sent":3}', { status: 200 });
    }) as unknown as typeof fetch;
    const line = await runSiteJob(SITE_JOBS[1], { baseUrl: 'http://127.0.0.1:3000/', secret: 's3cret', fetchImpl });
    expect(calls).toEqual([{ url: 'http://127.0.0.1:3000/api/cron/mail', auth: 'Bearer s3cret', method: 'POST' }]);
    expect(line).toBe('mail: 200 {"ok":true,"sent":3}');
  });

  it('never throws when the server cannot be reached', async () => {
    const fetchImpl = (async () => {
      throw new Error('ECONNREFUSED');
    }) as unknown as typeof fetch;
    expect(await runSiteJob(SITE_JOBS[0], { baseUrl: 'http://127.0.0.1:1', secret: 'x', fetchImpl })).toBe('reminders: failed: ECONNREFUSED');
  });

  it('reads India time, and catches up the digest only on a Monday daytime', () => {
    // 2026-12-07 is a Monday; 04:30 UTC is 10:00 IST.
    const monday = istClock(new Date('2026-12-07T04:30:00Z'));
    expect(monday).toEqual({ hour: 10, weekday: 1 });
    const digest = SITE_JOBS.find((j) => j.name === 'digest')!;
    expect(digest.catchUp!(monday.hour, monday.weekday)).toBe(true);
    const tuesday = istClock(new Date('2026-12-08T04:30:00Z'));
    expect(digest.catchUp!(tuesday.hour, tuesday.weekday)).toBe(false);
    // No mail in the middle of the night after a restart.
    const night = istClock(new Date('2026-12-07T20:30:00Z'));
    expect(SITE_JOBS.find((j) => j.name === 'mail')!.catchUp!(night.hour, night.weekday)).toBe(false);
  });
});

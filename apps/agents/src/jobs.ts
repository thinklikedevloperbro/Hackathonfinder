import cron from 'node-cron';
import { errorMessage } from './errors';
import { SCRAPE_TIMEZONE } from './slots';

// The website's own scheduled jobs (deadline reminders, onboarding mail, weekly digest) on a
// long-running server such as Hostinger, where there is no Vercel Cron. Each job calls the
// site's own /api/cron/* route on localhost with CRON_SECRET, so it runs exactly the code
// Vercel Cron runs. The jobs are safe to repeat: each tracks what it already sent.

export interface SiteJob {
  name: string;
  /** Cron expression in India time. */
  cron: string;
  path: string;
  /** Run once at start-up when this returns true (a slot missed while the server was off). */
  catchUp?: (istHour: number, istWeekday: number) => boolean;
}

export const SITE_JOBS: SiteJob[] = [
  // Every six hours in the daytime: a reminder is due N days before a deadline, so checking
  // more often than Vercel Hobby's once a day reminds people closer to the promised time.
  { name: 'reminders', cron: '0 9,15,21 * * *', path: '/api/cron/reminders', catchUp: (h) => h >= 9 && h < 22 },
  // Onboarding sequence: the next step for everyone due, 09:00 IST.
  { name: 'mail', cron: '0 9 * * *', path: '/api/cron/mail', catchUp: (h) => h >= 9 && h < 22 },
  // Weekly digest on Monday 09:00 IST (each subscriber gets at most one in six days).
  { name: 'digest', cron: '0 9 * * 1', path: '/api/cron/digest', catchUp: (h, d) => d === 1 && h >= 9 && h < 22 },
  // IndexNow (Bing, Edge, DuckDuckGo, Yahoo): an hour after each six-hourly scrape, the listings
  // changed in the last seven hours. Does nothing until INDEXNOW_KEY is set.
  { name: 'indexnow', cron: '0 3,9,15,21 * * *', path: '/api/cron/indexnow' },
];

export interface SiteJobsOptions {
  /** Where the site answers, e.g. http://127.0.0.1:3000. */
  baseUrl: string;
  secret: string;
  catchUp?: boolean;
  log?: (line: string) => void;
  fetchImpl?: typeof fetch;
  jobs?: SiteJob[];
  now?: () => Date;
}

const g = globalThis as typeof globalThis & { __hfSiteJobs?: { stop(): void } };

/** India-time hour (0–23) and weekday (0 = Sunday). */
export function istClock(d: Date): { hour: number; weekday: number } {
  const ist = new Date(d.getTime() + 330 * 60_000);
  return { hour: ist.getUTCHours(), weekday: ist.getUTCDay() };
}

/** Calls one job's route; resolves with a log line, never throws. */
export async function runSiteJob(job: SiteJob, opts: Pick<SiteJobsOptions, 'baseUrl' | 'secret' | 'fetchImpl'>): Promise<string> {
  const f = opts.fetchImpl ?? fetch;
  try {
    const res = await f(`${opts.baseUrl.replace(/\/+$/, '')}${job.path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${opts.secret}` },
      signal: AbortSignal.timeout(15 * 60_000),
    });
    const body = (await res.text()).slice(0, 300);
    return `${job.name}: ${res.status} ${body}`;
  } catch (err) {
    return `${job.name}: failed: ${errorMessage(err)}`;
  }
}

/** Starts the site's job timers once per process; later calls reuse the first. */
export function startSiteJobs(opts: SiteJobsOptions): { stop(): void } {
  if (g.__hfSiteJobs) return g.__hfSiteJobs;
  const log = opts.log ?? ((line: string) => console.log(`[jobs] ${line}`));
  const jobs = opts.jobs ?? SITE_JOBS;
  const tasks = jobs.map((job) =>
    cron.schedule(job.cron, async () => log(await runSiteJob(job, opts)), { timezone: SCRAPE_TIMEZONE, name: `hackathonfinder-${job.name}`, noOverlap: true })
  );
  log(`scheduled ${jobs.map((j) => `${j.name} (${j.cron})`).join(', ')} ${SCRAPE_TIMEZONE}`);
  if (opts.catchUp) {
    // Give the server a minute to finish starting before it calls itself.
    const timer = setTimeout(async () => {
      const { hour, weekday } = istClock((opts.now ?? (() => new Date()))());
      for (const job of jobs) if (job.catchUp?.(hour, weekday)) log(`catch-up ${await runSiteJob(job, opts)}`);
    }, 60_000);
    timer.unref?.();
  }
  const handle = {
    stop() {
      for (const t of tasks) t.stop();
      if (g.__hfSiteJobs === handle) g.__hfSiteJobs = undefined;
    },
  };
  g.__hfSiteJobs = handle;
  return handle;
}

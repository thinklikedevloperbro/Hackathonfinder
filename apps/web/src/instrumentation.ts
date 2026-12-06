// Runs once when the Next.js server starts. On a long-running Node server (Hostinger, a VPS,
// `pnpm start` on a computer) it starts two sets of timers; on Vercel neither runs (serverless
// functions can't keep a timer; Vercel Cron calls /api/cron/* instead, see vercel.json).
//
// 1. Discovery: scrapes every six hours (02:00, 08:00, 14:00 and 20:00 India time; see
//    apps/agents). Off when SCRAPE_SCHEDULER=off. In production (`next start`) it also catches
//    up once on a slot that was missed while the server was off; SCRAPE_CATCHUP=on does that in
//    development too, SCRAPE_CATCHUP=off never.
// 2. Site jobs: deadline reminders, onboarding mail and the weekly digest, by calling this
//    server's own /api/cron/* routes with CRON_SECRET (apps/agents/src/jobs.ts). On in
//    production when CRON_SECRET is set; JOB_SCHEDULER=off turns them off, JOB_SCHEDULER=on
//    turns them on in development. Set JOB_SCHEDULER=off if an outside cron already calls them.

export async function register() {
  // This exact check lets Next leave the engine out of the edge bundle.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    if (process.env.VERCEL || !process.env.MONGODB_URI) return;
    const { startScheduler, startSiteJobs } = await import('@hackathonfinder/agents');
    if (process.env.SCRAPE_SCHEDULER !== 'off') {
      const catchUp = process.env.SCRAPE_CATCHUP ? process.env.SCRAPE_CATCHUP === 'on' : process.env.NODE_ENV === 'production';
      startScheduler({ catchUp, log: (line) => console.log(`[scrape] ${line}`) });
    }
    const jobs = process.env.JOB_SCHEDULER ? process.env.JOB_SCHEDULER === 'on' : process.env.NODE_ENV === 'production';
    if (jobs && process.env.CRON_SECRET) {
      startSiteJobs({
        baseUrl: `http://127.0.0.1:${process.env.PORT || 3000}`,
        secret: process.env.CRON_SECRET,
        catchUp: process.env.NODE_ENV === 'production',
        log: (line) => console.log(`[jobs] ${line}`),
      });
    } else if (jobs) {
      console.log('[jobs] CRON_SECRET is not set: reminders, onboarding mail and the digest will not run.');
    }
  }
}

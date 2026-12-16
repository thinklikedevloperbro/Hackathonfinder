import { route } from '@/server/api';
import { assertCron } from '@/server/cron';
import { submitRecentListings } from '@/server/indexNow';

// Every six hours (the agents scheduler, Vercel Cron or any outside cron): tells Bing and the
// other IndexNow engines about listings added or changed since the last run. Off until
// INDEXNOW_KEY is set.
const handler = route(
  async ({ req }) => {
    assertCron(req);
    return submitRecentListings();
  },
  { auth: 'none' }
);

export const GET = handler;
export const POST = handler;

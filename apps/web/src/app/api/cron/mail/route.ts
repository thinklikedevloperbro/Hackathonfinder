import { route } from '@/server/api';
import { assertCron } from '@/server/cron';
import { processDueSequenceMails } from '@/server/mailAutomation';

// Runs once a day at 09:00 IST: sends the next step for everyone who is due.
const handler = route(
  async ({ req }) => {
    assertCron(req);
    return processDueSequenceMails();
  },
  { auth: 'none' }
);

export const maxDuration = 300;
export const GET = handler;
export const POST = handler;

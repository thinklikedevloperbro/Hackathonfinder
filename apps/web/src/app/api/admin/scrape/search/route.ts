import { after } from 'next/server';
import { z } from 'zod';
import { ApiError, readBody } from '@/server/api';
import { adminRoute, audit, scraperError } from '@/server/admin';
import { listingsChanged } from '@/server/hackathons';
import { startSearch } from '@/server/scrape';

// "Search and add": the admin types a query, the engine searches the chosen places for it
// and sends every result through the normal pipeline. The response comes back as soon as
// the run is recorded; the dashboard follows the run like any other scrape.

export const dynamic = 'force-dynamic';
// On Vercel the run keeps going after the response (after()), up to this limit.
export const maxDuration = 300;

const Body = z
  .object({
    query: z.string().trim().min(2).max(160),
    where: z
      .array(z.enum(['web', 'linkedin', 'instagram', 'facebook']))
      .min(1)
      .max(4),
    results: z.number().int().min(20).max(100).default(40),
  })
  .strict();

export const POST = adminRoute(
  async ({ req, user }) => {
    const body = await readBody(req, Body);
    let res: Awaited<ReturnType<typeof startSearch>>;
    try {
      res = await startSearch({ query: body.query, where: body.where, results: body.results, startedBy: user.id });
    } catch (err) {
      // The query itself was refused (e.g. only symbols): say why instead of a server error.
      if (err instanceof Error && /two letters|where to search/.test(err.message)) throw new ApiError(400, 'bad_query', err.message);
      throw scraperError(err);
    }
    if (!res.alreadyRunning) {
      await audit(user, 'scrape.search', 'scrape', res.runId, `Searched "${res.query}" on ${body.where.join(', ')}`);
      const done = res.done;
      // Keep the function alive until the run ends, then show the new listings everywhere at once.
      if (done)
        after(async () => {
          await done;
          listingsChanged();
        });
    }
    return { runId: res.runId, alreadyRunning: res.alreadyRunning, query: res.query, capped: res.capped };
  },
  { limit: 6, windowMs: 60_000 }
);

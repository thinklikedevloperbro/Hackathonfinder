import { connectDb, disconnectDb, isDbConfigured, loadEnv } from '@hackathonfinder/db';
import { CONNECTORS } from './connectors';
import { errorMessage } from './errors';
import { runScrapeNow, startScheduler } from './launch';
import { repairListings } from './repair';
import { redact, runScrape } from './run';
import { SEARCH_TARGETS, searchRunPlan } from './searchRun';
import { sourceStatuses, syncSources } from './sources';

// pnpm agents:run -- [--source unstop,devfolio] [--limit 20] [--dry-run]
// pnpm agents:schedule            long-running worker: scrapes every six hours (02:00, 08:00, 14:00, 20:00 IST)
// pnpm agents:sources -- [--sync] lists sources, missing keys and health
// tsx src/cli.ts repair [--dry-run]  brings existing listings in line with the current rules
// pnpm agents:search -- "hackathon pune december" [--where web,linkedin,instagram,facebook] [--results 40] [--dry-run]
//                                 searches the web for one query and adds what it finds (Search and add)

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0) return undefined;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : '';
}

const has = (name: string) => process.argv.includes(`--${name}`);
const print = (line: string) => console.log(line);

async function run(): Promise<number> {
  const sources = arg('source')?.split(',').map((s) => s.trim()).filter(Boolean);
  const limit = Number(arg('limit')) || undefined;
  const dryRun = has('dry-run');
  if (dryRun || !isDbConfigured()) {
    if (!isDbConfigured()) print('MONGODB_URI is not set: dry run without the database.');
    const res = await runScrape({ trigger: 'manual', sources, limit, dryRun: true, log: print, useDb: isDbConfigured() });
    for (const i of res.items) print(`  ${i.action.padEnd(8)} ${i.source.padEnd(11)} ${i.title.slice(0, 70)}${i.city ? ` · ${i.city}` : i.mode === 'online' ? ' · Online' : ''}${i.reason ? `  (${i.reason.slice(0, 90)})` : ''}`);
    print(`\n${res.status}: ${JSON.stringify(res.counts)} unchanged ${res.unchanged} in ${Math.round(res.durationMs / 1000)} s`);
    return res.status === 'failed' ? 1 : 0;
  }
  await connectDb();
  const res = await runScrapeNow({ trigger: 'manual', sources, limit, log: print });
  if (res.skipped) {
    print(res.skipped === 'already-running' ? `A scrape is already running (run ${res.runId}).` : `This slot already ran (run ${res.runId}).`);
    return 1;
  }
  const r = res.result!;
  print(`\nRun ${res.runId}: ${r.status}. ${r.counts.created} live, ${r.counts.review} for review, ${r.counts.updated} updated, ${r.counts.merged} merged, ${r.unchanged} unchanged, ${r.counts.rejected} rejected, ${r.counts.errors} errors.`);
  print(`Images stored: ${r.images.stored} (failed ${r.images.failed}); map lookups: ${r.geocoding.requests} (${r.geocoding.found} found); ${Math.round(r.durationMs / 1000)} s.`);
  return r.status === 'failed' ? 1 : 0;
}

function printItems(items: Awaited<ReturnType<typeof runScrape>>['items']) {
  for (const i of items) print(`  ${i.action.padEnd(8)} ${i.source.padEnd(11)} ${i.title.slice(0, 70)}${i.city ? ` · ${i.city}` : i.mode === 'online' ? ' · Online' : ''}${i.reason ? `  (${i.reason.slice(0, 90)})` : ''}`);
}

/** Search and add: one query through the search API and the whole pipeline. */
async function search(): Promise<number> {
  const words: string[] = [];
  for (let i = 3; i < process.argv.length; i++) {
    const a = process.argv[i];
    if (a.startsWith('--')) {
      if (a !== '--dry-run' && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) i++;
      continue;
    }
    words.push(a);
  }
  let plan: ReturnType<typeof searchRunPlan>;
  try {
    plan = searchRunPlan({ query: words.join(' '), where: arg('where')?.split(',').filter(Boolean), results: Number(arg('results')) || undefined });
  } catch (err) {
    print(`${errorMessage(err)}\nUsage: tsx src/cli.ts search "<query>" [--where ${SEARCH_TARGETS.join(',')}] [--results 20|40|60|80|100] [--dry-run]`);
    return 2;
  }
  const dryRun = has('dry-run') || !isDbConfigured();
  print(`Searching "${plan.query}" on ${plan.sources.join(', ')} (${plan.pages * 20} results each)${dryRun ? ', dry run: nothing is saved' : ''}.`);
  if (dryRun) {
    const res = await runScrape({ trigger: 'manual', sources: plan.sources, config: plan.config, dryRun: true, log: print, useDb: isDbConfigured() });
    printItems(res.items);
    print(`\n${res.status}: ${JSON.stringify(res.counts)} unchanged ${res.unchanged} in ${Math.round(res.durationMs / 1000)} s`);
    return res.status === 'failed' ? 1 : 0;
  }
  await connectDb();
  const res = await runScrapeNow({ trigger: 'manual', sources: plan.sources, config: plan.config, query: plan.query, log: print });
  if (res.skipped) {
    print(res.skipped === 'already-running' ? `A scrape is already running (run ${res.runId}); try again when it ends.` : `Skipped (run ${res.runId}).`);
    return 1;
  }
  const r = res.result!;
  printItems(r.items);
  print(`\nRun ${res.runId}: ${r.status}. ${r.counts.found} found, ${r.counts.created} added live, ${r.counts.updated + r.counts.merged} already listed (updated or merged), ${r.unchanged} unchanged, ${r.counts.rejected} rejected, ${r.counts.errors} errors, ${Math.round(r.durationMs / 1000)} s.`);
  return r.status === 'failed' ? 1 : 0;
}

async function schedule(): Promise<number> {
  await connectDb();
  await syncSources();
  // The worker is the long-running process here, so it also catches up on a slot missed while it was off.
  startScheduler({ catchUp: !has('no-catch-up'), log: (l) => print(`[schedule] ${l}`), run: { log: (l) => print(`  ${l}`) } });
  print('Scheduler running. Ctrl+C to stop.');
  await new Promise<void>((resolve) => {
    process.once('SIGINT', resolve);
    process.once('SIGTERM', resolve);
  });
  return 0;
}

async function sources(): Promise<number> {
  if (!isDbConfigured()) {
    for (const c of CONNECTORS) print(`${c.slug.padEnd(12)} ${c.kind.padEnd(9)} ${(c.requiredEnv ?? []).length ? `needs ${(c.requiredEnv ?? []).join(', ')}` : 'ready'}  ${c.description}`);
    return 0;
  }
  await connectDb();
  if (has('sync')) {
    await syncSources();
    print('Sources synced.');
  }
  for (const s of await sourceStatuses()) {
    const env = s.missingEnv.length ? `needs ${s.missingEnv.join(', ')}` : s.optionalEnv.length ? `optional: ${s.optionalEnv.join(', ')}` : '';
    print(
      `${s.slug.padEnd(12)} ${(s.enabled ? 'on' : 'off').padEnd(4)} ${s.health.padEnd(9)} last ${s.lastRunAt ? new Date(s.lastRunAt).toISOString() : 'never'} (${s.lastItemCount ?? 0} items)${s.lastError ? ` error: ${s.lastError.slice(0, 80)}` : ''}${env ? `  [${env}]` : ''}`
    );
  }
  return 0;
}

async function repair(): Promise<number> {
  await connectDb();
  const res = await repairListings({ dryRun: has('dry-run'), log: (l) => print(`  ${l}`) });
  print(
    `\n${has('dry-run') ? 'Would change' : 'Changed'}: checked ${res.checked}, split ${res.split}, took down ${res.takenDown.length}, updated ${res.updated} (${Object.entries(res.fields)
      .map(([k, n]) => `${k} ${n}`)
      .join(', ')}), placeholder copies deleted ${res.imagesRemoved}`
  );
  return 0;
}

async function main() {
  loadEnv();
  const command = process.argv[2];
  const commands: Record<string, () => Promise<number>> = { run, search, schedule, sources, repair };
  if (!command || !commands[command]) {
    print('Usage: tsx src/cli.ts run [--source a,b] [--limit n] [--dry-run] | search "<query>" [--where web,linkedin] [--results 40] [--dry-run] | schedule [--no-catch-up] | sources [--sync] | repair [--dry-run]');
    process.exitCode = 2;
    return;
  }
  try {
    process.exitCode = await commands[command]();
  } catch (err) {
    console.error(redact(`Error: ${errorMessage(err)}`));
    process.exitCode = 1;
  } finally {
    await disconnectDb().catch(() => {});
  }
}

void main();

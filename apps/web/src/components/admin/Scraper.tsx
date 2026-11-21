'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { Radar, Search } from 'lucide-react';
import { apiFetch } from '@/lib/apiClient';
import ScrapeRun, { isActive, startedByLabel } from './ScrapeRun';
import type { ScrapeRunSummary, ScrapeSource } from './types';
import { ActionStatus, Ago, Badge, Button, duration, Empty, ErrorBox, inputClass, labelClass, Loading, num, PageHeader, Panel, Select, Table, Td, Th, useAction, When } from './ui';

interface Overview {
  schedule: { times: string[]; timezone: string; label: string; nextRunAt: string };
  runs: ScrapeRunSummary[];
  error: string;
}

function Sources() {
  const { data, error, mutate } = useSWR<{ sources: ScrapeSource[]; error: string }>('/api/admin/scrape/sources');
  const { busy, error: actionError, run } = useAction();
  if (error) return <ErrorBox>{error.message}</ErrorBox>;
  if (!data) return <Loading>Loading sources…</Loading>;
  if (data.error) return <ErrorBox>{data.error}</ErrorBox>;
  if (!data.sources.length) return <Empty title="No sources yet">The scraper hasn’t registered any sources.</Empty>;

  const toggle = async (s: ScrapeSource) => {
    const ok = await run(s.slug, () => apiFetch(`/api/admin/scrape/sources/${encodeURIComponent(s.slug)}`, { method: 'PATCH', body: { enabled: !s.enabled } }));
    if (ok) await mutate();
  };

  return (
    <div className="space-y-3">
      <ActionStatus error={actionError} done="" />
      <Table className="border-0">
        <thead>
          <tr>
            <Th>Source</Th>
            <Th>On</Th>
            <Th>Health</Th>
            <Th>Last run</Th>
            <Th right>Items</Th>
            <Th>Needs</Th>
          </tr>
        </thead>
        <tbody>
          {data.sources.map((s) => (
            <tr key={s.slug}>
              <Td className="min-w-[200px] max-w-[320px]">
                <span className="font-medium">{s.name}</span> <span className="text-xs text-neutral-500">{s.kind}</span>
                {s.description && <span className="block text-xs text-neutral-500">{s.description}</span>}
                {s.lastError && <span className="mt-1 block break-words text-xs">! {s.lastError}</span>}
              </Td>
              <Td>
                <Button size="sm" variant={s.enabled ? 'primary' : 'secondary'} busy={busy === s.slug} disabled={Boolean(busy)} onClick={() => toggle(s)} aria-pressed={s.enabled} aria-label={`${s.enabled ? 'Turn off' : 'Turn on'} ${s.name}`}>
                  {s.enabled ? 'On' : 'Off'}
                </Button>
              </Td>
              <Td>
                <Badge tone={s.health === 'ok' ? 'solid' : s.health === 'unknown' ? 'muted' : 'outline'}>{s.health}</Badge>
              </Td>
              <Td className="whitespace-nowrap text-xs">
                <Ago at={s.lastRunAt} />
                {s.lastSuccessAt && s.lastSuccessAt !== s.lastRunAt && (
                  <span className="block text-neutral-500">
                    worked <Ago at={s.lastSuccessAt} />
                  </span>
                )}
              </Td>
              <Td right>{num(s.lastItemCount ?? null)}</Td>
              <Td className="text-xs">{s.missingEnv.length ? <span className="font-mono">{s.missingEnv.join(', ')}</span> : <span className="text-neutral-500">Nothing</span>}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}

function History({ runs, current, onPick }: { runs: ScrapeRunSummary[]; current: string | null; onPick: (id: string) => void }) {
  if (!runs.length) return <p className="p-4 text-sm text-neutral-500">No runs yet. Press “Scrape now” to start the first one.</p>;
  return (
    <Table className="border-0">
      <thead>
        <tr>
          <Th>Started</Th>
          <Th>By</Th>
          <Th>Status</Th>
          <Th right>Found</Th>
          <Th right>Added</Th>
          <Th right>Updated</Th>
          <Th right>Review</Th>
          <Th right>Errors</Th>
          <Th right>Took</Th>
          <Th right>Open</Th>
        </tr>
      </thead>
      <tbody>
        {runs.map((r) => (
          <tr key={r.id} className={current === r.id ? 'bg-neutral-100' : undefined}>
            <Td className="whitespace-nowrap text-xs">
              <When at={r.startedAt} />
            </Td>
            <Td className="max-w-[220px] text-xs">
              {startedByLabel(r.startedBy, r.trigger)}
              {r.query && <span className="block truncate text-neutral-500" title={r.query}>Search “{r.query}”</span>}
            </Td>
            <Td>
              <Badge tone={isActive(r.status) ? 'solid' : r.status === 'failed' ? 'muted' : 'outline'}>{r.status}</Badge>
            </Td>
            <Td right>{num(r.counts.found)}</Td>
            <Td right>{num(r.counts.created)}</Td>
            <Td right>{num(r.counts.updated + r.counts.merged)}</Td>
            <Td right>{num(r.counts.review)}</Td>
            <Td right>{num(r.counts.errors)}</Td>
            <Td right className="text-xs">
              {r.finishedAt ? duration(new Date(r.finishedAt).getTime() - new Date(r.startedAt).getTime()) : '–'}
            </Td>
            <Td right className="whitespace-nowrap">
              <button type="button" className="text-xs underline underline-offset-2" onClick={() => onPick(r.id)}>
                Show here
              </button>
              <Link href={`/admin/scraper/${r.id}`} className="ml-3 text-xs underline underline-offset-2">
                Details
              </Link>
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

type Place = 'web' | 'linkedin' | 'instagram' | 'facebook';
const PLACES: { value: Place; label: string }[] = [
  { value: 'web', label: 'Web' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'facebook', label: 'Facebook' },
];
const RESULT_COUNTS = ['20', '40', '60', '80', '100'] as const;

/** Ready-made searches: what students look for most, with this year in them. */
function quickSearches(now = new Date()): string[] {
  const year = now.getFullYear();
  const month = now.toLocaleString('en-US', { month: 'long', timeZone: 'Asia/Kolkata' });
  return [`trending hackathons India ${year}`, `hackathon registration open ${month} ${year}`, `college hackathon ${month} ${year}`, `AI hackathon India ${year}`, `ideathon ${year} students`];
}

/**
 * "Search and add": any query, searched on the open web and as public posts on LinkedIn,
 * Instagram and Facebook. Every result goes through the same checks as "Scrape now", and
 * complete events go live straight away; the run view below lists them with a Remove button.
 */
function SearchAndAdd({ onStarted }: { onStarted: (runId: string) => void }) {
  const [query, setQuery] = useState('');
  const [where, setWhere] = useState<Place[]>(['web', 'linkedin', 'instagram', 'facebook']);
  const [results, setResults] = useState<(typeof RESULT_COUNTS)[number]>('40');
  const { busy, error, done, run } = useAction();
  const quick = quickSearches();

  const toggle = (p: Place) => setWhere((w) => (w.includes(p) ? w.filter((x) => x !== p) : [...w, p]));
  const submit = async (text = query) => {
    const q = text.trim();
    if (q.length < 2 || !where.length) return;
    setQuery(q);
    const res = await run(
      'search',
      () => apiFetch<{ runId: string; alreadyRunning: boolean; query: string; capped: boolean }>('/api/admin/scrape/search', { body: { query: q, where, results: Number(results) } }),
      (r) =>
        r.alreadyRunning
          ? 'A scrape is already running, so you are watching that one. Search again when it ends.'
          : `Searching “${r.query}”. New hackathons show up below as they are found.${r.capped ? ' On the hosted site the web part reads at most 40 results to fit the five-minute limit; run pnpm agents:search on a computer for more.' : ''}`
    );
    if (res) onStarted(res.runId);
  };

  return (
    <Panel title="Search and add">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="block min-w-0 flex-1">
            <span className={labelClass}>Search for</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. trending hackathons India, hackathon Pune this weekend"
              className={inputClass}
              maxLength={160}
              enterKeyHint="search"
            />
          </label>
          <div className="w-full sm:w-36">
            <span className={labelClass}>Results per place</span>
            <Select label="Results per place" value={results} onChange={setResults} options={RESULT_COUNTS.map((n) => ({ value: n, label: `${n} results` }))} />
          </div>
          <Button type="submit" variant="primary" icon={Search} busy={busy === 'search'} disabled={query.trim().length < 2 || !where.length}>
            Search and add
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-neutral-600">Search in</span>
          {PLACES.map((p) => (
            <Button key={p.value} size="sm" variant={where.includes(p.value) ? 'primary' : 'secondary'} aria-pressed={where.includes(p.value)} onClick={() => toggle(p.value)}>
              {p.label}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-xs font-medium text-neutral-600">Try</span>
          {quick.map((q) => (
            <button key={q} type="button" className="text-xs underline underline-offset-2 disabled:opacity-40" disabled={Boolean(busy) || !where.length} onClick={() => void submit(q)}>
              {q}
            </button>
          ))}
        </div>
        <ActionStatus error={error} done={done} />
        <p className="text-xs text-neutral-500">
          Searches Google for these words through the search API, opens every result and adds each complete event through the same checks as Scrape now: dates, place on the map, banner and
          duplicates. LinkedIn, Instagram and Facebook are searched for public posts; we never log in to them. A query that names no kind of event gets “hackathon” added. Each 20 results is one search request per place.
        </p>
      </form>
    </Panel>
  );
}

/** "Scrape now", the live run, the twice-a-day schedule, sources and run history. */
export default function Scraper() {
  const { data, error, mutate } = useSWR<Overview>('/api/admin/scrape', {
    refreshInterval: (latest) => (latest?.runs.some((r) => isActive(r.status)) ? 5000 : 30_000),
  });
  const [runId, setRunId] = useState<string | null>(null);
  const { busy, error: startError, done, run } = useAction();

  // Opening the page while a run is going shows that run.
  useEffect(() => {
    const latest = data?.runs[0];
    if (!runId && latest && isActive(latest.status)) setRunId(latest.id);
  }, [data, runId]);

  const start = async (sources: string[] = []) => {
    const key = sources.length ? 'deep' : 'start';
    const res = await run(key, () => apiFetch<{ runId: string; alreadyRunning: boolean }>('/api/admin/scrape', { body: sources.length ? { sources } : {} }), (r) =>
      r.alreadyRunning
        ? 'A scrape was already running, so you’re watching that one.'
        : sources.length
          ? 'Deep web scan started. It searches the India-wide query matrix, public sitemaps/RSS feeds and list pages.'
          : 'Scrape started. New hackathons appear below as each source is checked.'
    );
    if (res) {
      setRunId(res.runId);
      void mutate();
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Scraper"
        description={data ? `${data.schedule.label}.` : 'Finds new hackathons on every source.'}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="lg" icon={Search} busy={busy === 'deep'} onClick={() => start(['web'])}>
              Deep scan
            </Button>
            <Button variant="primary" size="lg" icon={Radar} busy={busy === 'start'} onClick={() => start()}>
              Scrape now
            </Button>
          </div>
        }
      />
      <ActionStatus error={startError} done={done} />
      {error && <ErrorBox>{error.message}</ErrorBox>}
      {data?.error && (
        <ErrorBox>
          {data.error}
          <span className="mt-1 block text-xs">The schedule and buttons are ready; results show here as soon as the scraper engine is connected.</span>
        </ErrorBox>
      )}

      <SearchAndAdd
        onStarted={(id) => {
          setRunId(id);
          void mutate();
        }}
      />

      {runId && <ScrapeRun key={runId} id={runId} />}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Panel title="Schedule">
          {data ? (
            <div className="space-y-2 text-sm">
              <p>{data.schedule.label}.</p>
              <p>
                Next run: <strong className="font-semibold"><When at={data.schedule.nextRunAt} /></strong> IST
              </p>
              <p className="text-xs text-neutral-500">
                “Scrape now” runs every enabled source straight away. “Deep scan” runs only the web source with its full India-wide query matrix, sitemaps and list-page crawl. Only one scrape runs at a time.
              </p>
            </div>
          ) : (
            <Loading />
          )}
        </Panel>
        <Panel title="Sources" flush>
          <Sources />
        </Panel>
      </div>

      <Panel title="Run history" flush>
        {data ? <History runs={data.runs} current={runId} onPick={setRunId} /> : <Loading />}
      </Panel>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, LocateFixed, MapPin, Search } from 'lucide-react';
import { MODES, type Mode } from '@hackathonfinder/shared';
import { parseSmartQuery } from '@/lib/smartSearch';
import { NEAR_ME_FILTERS, toQueryString } from '@/lib/filters';
import { useMyLocation } from '@/lib/useMyLocation';
import { cn } from '@/lib/cn';
import ContainerSnowCap from '@/components/christmas/ContainerSnowCap';

/** The Location select's value while "near me" is on. */
const NEAR = 'near';

export interface CityOption {
  slug: string;
  name: string;
  open: number;
}

const SHORTCUTS = [
  { label: 'AI / ML', theme: 'ai-ml' },
  { label: 'Web3', theme: 'web3' },
  { label: 'FinTech', theme: 'fintech' },
  { label: 'Web development', theme: 'web-dev' },
] as const;

/**
 * The homepage search. The keyword box understands plain English ("free AI hackathon in Pune
 * this month") through the same parser as before; Location and Mode, when picked, override
 * what the text said. Results open on the Explore page with the filters in the URL.
 */
/** `seasonal` adds the Christmas snow cap (and the room above it for the snow). */
export default function HomeSearch({ cities, seasonal = false }: { cities: CityOption[]; seasonal?: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [mode, setMode] = useState<Mode | ''>('');
  const [pending, setPending] = useState(false);
  const { location, state: locateState, locate, clear } = useMyLocation();
  // Set when the student turns location on before the browser has answered.
  const [wantNear, setWantNear] = useState(false);
  const near = city === NEAR && Boolean(location);

  useEffect(() => {
    if (wantNear && location) {
      setCity(NEAR);
      setWantNear(false);
    }
    if (wantNear && (locateState === 'denied' || locateState === 'unavailable')) setWantNear(false);
  }, [wantNear, location, locateState]);

  /** The map button: on asks for the location and searches nearest first; off forgets it. */
  const toggleLocation = () => {
    if (near) {
      clear();
      setCity('');
      return;
    }
    if (location) {
      setCity(NEAR);
      return;
    }
    setWantNear(true);
    locate();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const { filters } = parseSmartQuery(query.trim());
    if (near) {
      filters.sort = 'nearest';
      filters.city = '';
    } else if (city && city !== NEAR) filters.city = city;
    if (mode) filters.modes = [mode];
    setPending(true);
    router.push(
      filters.sort === 'nearest' ? `/near-me${toQueryString(filters, NEAR_ME_FILTERS)}` : `/hackathons${toQueryString(filters)}`
    );
  };

  return (
    <div>
      {/* The enquiry counter. */}
      <p className={`${seasonal ? 'mb-4' : 'mb-2'} flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-board`} aria-hidden="true">
        <span className="rounded-[3px] bg-board px-1.5 py-0.5 font-bold text-navy">i</span>
        Enquiry
      </p>
      <form
        role="search"
        aria-label="Search hackathons"
        onSubmit={submit}
        className="relative rounded-lg border-2 border-ink/80 bg-card p-2 shadow-[5px_5px_0_0_rgb(255_198_41)]"
      >
        {seasonal && <ContainerSnowCap id="searchbar" thickness="md" />}
        <div className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
          <label className="relative flex min-w-0 flex-1 items-center">
            <span className="sr-only">Search hackathons or technologies</span>
            <Search className="pointer-events-none absolute left-3.5 h-[18px] w-[18px] text-muted" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, tech or organizer…"
              className="h-12 w-full rounded-md bg-transparent pl-11 pr-3 text-[16px] text-ink placeholder:text-muted/80 focus:bg-surface focus:outline-none"
              autoComplete="off"
              enterKeyHint="search"
            />
          </label>

          <div className="hidden w-px self-stretch bg-line lg:block" aria-hidden="true" />

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-stretch lg:contents">
            <div className="relative col-span-2 flex items-center sm:col-span-1 sm:min-w-[200px] sm:flex-1 lg:w-56 lg:flex-none">
              {/* The map button switches "near me" on and off; the select still offers every city. */}
              <button
                type="button"
                onClick={toggleLocation}
                aria-pressed={near}
                aria-label={near ? 'Turn off your location' : 'Use my location'}
                title={near ? 'Turn off your location' : 'Use my location'}
                className={cn(
                  'absolute left-1.5 z-10 flex h-9 w-9 items-center justify-center rounded-[5px] border transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-board/60',
                  near ? 'border-navy bg-board text-navy' : 'border-transparent text-muted hover:border-line hover:bg-surface hover:text-ink'
                )}
              >
                {wantNear && locateState === 'locating' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : near ? (
                  <LocateFixed className="h-[18px] w-[18px]" aria-hidden="true" />
                ) : (
                  <MapPin className="h-[18px] w-[18px]" aria-hidden="true" />
                )}
              </button>
              <label className="contents">
                <span className="sr-only">Location</span>
                <select
                  value={near ? NEAR : city === NEAR ? '' : city}
                  onChange={(e) => setCity(e.target.value)}
                  className={cn(
                    'h-12 w-full appearance-none rounded-md border border-line bg-card pl-12 pr-8 text-sm text-ink focus:border-ink focus:outline-none focus:ring-[3px] focus:ring-board/50 lg:border-transparent lg:hover:bg-surface',
                    near && 'font-semibold'
                  )}
                >
                  {location && <option value={NEAR}>Near me</option>}
                  <option value="">Anywhere</option>
                  <option value="online">Online only</option>
                  {cities.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                      {c.open ? ` (${c.open})` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <svg className="pointer-events-none absolute right-3 h-4 w-4 text-muted" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.06l3.71-3.83a.75.75 0 111.08 1.04l-4.25 4.39a.75.75 0 01-1.08 0L5.21 8.27a.75.75 0 01.02-1.06z" clipRule="evenodd" />
              </svg>
            </div>

            <fieldset className="col-span-2 sm:col-span-1">
              <legend className="sr-only">Participation mode</legend>
              <div className="flex h-12 rounded-md border border-line bg-surface p-1">
                {[{ value: '' as const, label: 'Any' }, ...MODES].map((m) => (
                  <label
                    key={m.value || 'any'}
                    className={cn(
                      'flex flex-1 cursor-pointer items-center justify-center rounded-[4px] px-3 font-display text-[14px] font-semibold uppercase tracking-[0.05em] transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-board',
                      mode === m.value ? 'bg-board text-navy' : 'text-muted hover:text-ink'
                    )}
                  >
                    <input
                      type="radio"
                      name="home-mode"
                      value={m.value}
                      checked={mode === m.value}
                      onChange={() => setMode(m.value)}
                      className="sr-only"
                    />
                    {m.label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <button type="submit" className="btn-primary h-12 px-6 text-[16px] lg:min-w-[130px]" disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
            {pending ? 'Searching…' : 'Search'}
          </button>
        </div>
      </form>

      {/* What the map button is doing; read out to screen readers as it changes. */}
      <p className="mt-2 min-h-[1.25rem] text-[13px] leading-5 text-ink/70" role="status" aria-live="polite">
        {near && location ? (
          <>
            Showing the nearest events to <span className="font-semibold text-ink">{location.label}</span>.{' '}
            <button type="button" onClick={toggleLocation} className="font-semibold text-ink underline decoration-board decoration-2 underline-offset-2">
              Turn off
            </button>
          </>
        ) : wantNear && locateState === 'locating' ? (
          'Finding you… your browser may ask for permission.'
        ) : locateState === 'denied' ? (
          'Location is blocked in your browser. Pick a city from the list instead.'
        ) : locateState === 'unavailable' ? (
          'We could not get your location. Pick a city from the list instead.'
        ) : null}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="mr-1 font-mono text-[11px] uppercase tracking-[0.16em] text-muted">Popular routes</span>
        {SHORTCUTS.map((s) => (
          <Link key={s.theme} href={`/themes/${s.theme}`} className="chip">
            {s.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

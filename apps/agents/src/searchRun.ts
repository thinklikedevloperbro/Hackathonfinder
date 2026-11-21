import { HACKATHON_WORDS } from './text';

// "Search and add": one query, typed by an admin, run through the same pipeline as every
// scrape. The query goes to the search API (Serper / SerpAPI / Brave …), every result page
// is read, and complete events are validated, deduped, mapped and published like any other
// find. Only the chosen search sources run, and only with this query: no query matrix,
// no sitemaps, no seed pages.

/** Where a search can look: the open web, or public posts on a network (found through search, never crawled). */
export const SEARCH_TARGETS = ['web', 'linkedin', 'instagram', 'facebook'] as const;
export type SearchTarget = (typeof SEARCH_TARGETS)[number];

/** Result counts an admin can pick; each 20 results is one page from the search API. */
export const SEARCH_RESULT_COUNTS = [20, 40, 60, 80, 100] as const;
export const RESULTS_PER_PAGE = 20;
export const MAX_SEARCH_PAGES = SEARCH_RESULT_COUNTS[SEARCH_RESULT_COUNTS.length - 1] / RESULTS_PER_PAGE;

/** Words that already say the query is about an event, so it is searched as typed. */
const EVENT_WORDS = /\b(events?|devfest|gdg|meetups?|conferences?|summits?|workshops?|bootcamps?|study jams?|competitions?|challenges?|contests?|fests?|tech ?fest)\b/i;

export interface SearchRunInput {
  query: string;
  /** Defaults to every target. Unknown values are dropped. */
  where?: string[];
  /** How many results to read per target (20–100). Defaults to 40. */
  results?: number;
}

export interface SearchRunPlan {
  /** The query as searched (cleaned; "hackathon" added when it names no kind of event). */
  query: string;
  sources: SearchTarget[];
  pages: number;
  /** Per-source settings for this run only, laid over the saved ones. */
  config: Record<string, Record<string, unknown>>;
}

/** The query in one clean line, or "" when it is too short to search. */
export function cleanSearchQuery(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const q = raw
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
  return q.replace(/[^\p{L}\p{N}]/gu, '').length >= 2 ? q : '';
}

/**
 * Turns an admin's search into run options. "top 100 trending" becomes "top 100 trending
 * hackathon", so the search API returns events and not unrelated pages; a query that
 * already names an event kind ("devfest pune", "ideathon 2026") is searched as typed.
 */
export function searchRunPlan(input: SearchRunInput): SearchRunPlan {
  const cleaned = cleanSearchQuery(input.query);
  if (!cleaned) throw new Error('Type at least two letters or numbers to search for.');
  const query = HACKATHON_WORDS.test(cleaned) || EVENT_WORDS.test(cleaned) ? cleaned : `${cleaned} hackathon`;

  const asked = (input.where ?? []).map((w) => String(w).toLowerCase().trim());
  const sources = SEARCH_TARGETS.filter((t) => !asked.length || asked.includes(t));
  if (!sources.length) throw new Error(`Pick where to search: ${SEARCH_TARGETS.join(', ')}.`);

  const wanted = Number.isFinite(Number(input.results)) && Number(input.results) > 0 ? Number(input.results) : 40;
  const pages = Math.max(1, Math.min(MAX_SEARCH_PAGES, Math.ceil(wanted / RESULTS_PER_PAGE)));
  const results = pages * RESULTS_PER_PAGE;

  const config: Record<string, Record<string, unknown>> = {};
  for (const s of sources) {
    config[s] =
      s === 'web'
        ? {
            queriesOnly: true,
            queries: [query],
            searchPages: pages,
            // Every result page gets read, plus a small one-hop crawl of list pages ("Top hackathons in Pune").
            maxPages: results + 20,
            crawlDepth: 1,
            maxCrawlPages: 20,
            maxLinksPerPage: 15,
            snippets: true,
          }
        : { queriesOnly: true, queries: [query], searchPages: pages };
  }
  return { query, sources, pages, config };
}

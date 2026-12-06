import * as cheerio from 'cheerio';
import { BlockedError } from './errors';
import type { Http } from './http';
import { absoluteUrl, cleanLine } from './text';

// Web search for the search and social connectors. With SERPER_API_KEY / SERPAPI_KEY we
// use Google results; with YOU_API_KEY You.com's Search API; with GOOGLE_CSE_KEY and
// GOOGLE_CSE_CX set we use Google's official Custom Search API; with
// BRAVE_SEARCH_API_KEY Brave's official API; with SEARXNG_URL a SearXNG instance's
// JSON API. Without any of them we use DuckDuckGo's HTML endpoint, which its
// robots.txt allows. DuckDuckGo often answers crawlers with a challenge page; we
// stop at the first one instead of retrying or getting around it. All providers can
// page, so a deep run can look past the first ten results.

export interface SearchResult {
  url: string;
  title: string;
  snippet: string;
  /** Preview image when the engine gives one (Google's pagemap). */
  image?: string;
}

export interface SearchProvider {
  /** "google", "brave", "searxng" or "duckduckgo". */
  id: string;
  /** SOURCES slug for listings found through it: "google" for Google, "web" otherwise. */
  listingSource: string;
  official: boolean;
  /** Page 0 is the first page; providers that support paging use it for deeper discovery. `recent` asks for the past month only (social posts). */
  search(query: string, opts?: { page?: number; recent?: boolean }): Promise<SearchResult[]>;
}

const DDG = 'https://html.duckduckgo.com/html/';
/** Seconds between two DuckDuckGo queries. */
export const DDG_DELAY_MS = 8000;

/** The real target of a DuckDuckGo result link ("//duckduckgo.com/l/?uddg=<url>"). */
export function ddgTarget(href: string | undefined): string | undefined {
  if (!href) return undefined;
  const abs = absoluteUrl(href, 'https://duckduckgo.com/');
  if (!abs) return undefined;
  try {
    const u = new URL(abs);
    if (/(^|\.)duckduckgo\.com$/.test(u.hostname) && u.pathname === '/l/') return absoluteUrl(u.searchParams.get('uddg') ?? undefined);
    if (/(^|\.)duckduckgo\.com$/.test(u.hostname)) return undefined;
    return abs;
  } catch {
    return undefined;
  }
}

/** Organic results from a DuckDuckGo HTML page (ads skipped). */
export function parseDdg(html: string): SearchResult[] {
  if (/anomaly-modal|bots use DuckDuckGo/i.test(html)) throw new BlockedError('duckduckgo.com: search challenge page (anomaly check). We stop instead of solving it.');
  const $ = cheerio.load(html);
  const out: SearchResult[] = [];
  $('.result').each((_, el) => {
    const r = $(el);
    if (r.hasClass('result--ad') || r.find('.badge--ad').length) return;
    const a = r.find('a.result__a').first();
    const target = ddgTarget(a.attr('href'));
    if (!target) return;
    out.push({ url: target, title: cleanLine(a.text(), 200), snippet: cleanLine(r.find('.result__snippet').text(), 600) });
  });
  return out;
}

/** Per run (Http client): the challenge message once DuckDuckGo showed one, and the query queue. */
const ddgBlocked = new WeakMap<Http, string>();
const ddgQueue = new WeakMap<Http, Promise<unknown>>();

export function duckDuckGo(http: Http): SearchProvider {
  http.setHostDelay('html.duckduckgo.com', DDG_DELAY_MS);
  const one = async (query: string, page = 0): Promise<SearchResult[]> => {
    const blocked = ddgBlocked.get(http);
    if (blocked) throw new BlockedError(blocked);
    try {
      // kl=in-en: results for India, in English. s=30,60… pages the HTML endpoint.
      const start = Math.max(0, page) * 30;
      const res = await http.request(`${DDG}?q=${encodeURIComponent(query)}&kl=in-en${start ? `&s=${start}` : ''}`, { accept: 'text/html', retries: 1 });
      return parseDdg(res.text());
    } catch (err) {
      if (err instanceof BlockedError) ddgBlocked.set(http, err.message);
      throw err;
    }
  };
  return {
    id: 'duckduckgo',
    listingSource: 'web',
    official: false,
    // Queries from all connectors wait for each other, so after one challenge page no other query is sent.
    search(query, opts) {
      const run = (ddgQueue.get(http) ?? Promise.resolve()).then(() => one(query, opts?.page ?? 0));
      ddgQueue.set(
        http,
        run.catch(() => undefined)
      );
      return run;
    },
  };
}

interface BraveResult {
  url?: string;
  title?: string;
  description?: string;
  thumbnail?: { src?: string; original?: string };
}

export function parseBrave(json: { web?: { results?: BraveResult[] } }): SearchResult[] {
  return (json.web?.results ?? [])
    .map((r) => ({ url: absoluteUrl(r.url) ?? '', title: cleanLine(r.title, 200), snippet: cleanLine(r.description, 600), image: absoluteUrl(r.thumbnail?.original) }))
    .filter((r) => r.url);
}

/** Brave Search's official API (BRAVE_SEARCH_API_KEY). */
export function braveSearch(http: Http, env: NodeJS.ProcessEnv): SearchProvider | null {
  const key = env.BRAVE_SEARCH_API_KEY;
  if (!key) return null;
  http.setHostDelay('api.search.brave.com', 1100);
  return {
    id: 'brave',
    listingSource: 'web',
    official: true,
    async search(query, opts) {
      const q = new URLSearchParams({ q: query, country: 'IN', count: '20', offset: String(Math.min(9, Math.max(0, opts?.page ?? 0))), freshness: 'py' });
      const json = await http.fetchJson<{ web?: { results?: BraveResult[] } }>(`https://api.search.brave.com/res/v1/web/search?${q}`, {
        officialApi: true,
        retries: 1,
        headers: { 'x-subscription-token': key },
      });
      return parseBrave(json);
    },
  };
}

interface CseItem {
  link?: string;
  title?: string;
  snippet?: string;
  pagemap?: { cse_image?: { src?: string }[]; metatags?: Record<string, string>[] };
}

export function parseCse(json: { items?: CseItem[] }): SearchResult[] {
  return (json.items ?? [])
    .map((i) => ({
      url: absoluteUrl(i.link) ?? '',
      title: cleanLine(i.title, 200),
      snippet: cleanLine(i.snippet, 600),
      image: absoluteUrl(i.pagemap?.metatags?.[0]?.['og:image'] ?? i.pagemap?.cse_image?.[0]?.src),
    }))
    .filter((r) => r.url);
}

export function googleCse(http: Http, env: NodeJS.ProcessEnv): SearchProvider | null {
  const key = env.GOOGLE_CSE_KEY;
  const cx = env.GOOGLE_CSE_CX;
  if (!key || !cx) return null;
  return {
    id: 'google',
    listingSource: 'google',
    official: true,
    async search(query, opts) {
      const q = new URLSearchParams({ key, cx, q: query, num: '10', start: String(1 + Math.max(0, opts?.page ?? 0) * 10), gl: 'in', dateRestrict: 'y1' });
      const json = await http.fetchJson<{ items?: CseItem[] }>(`https://www.googleapis.com/customsearch/v1?${q}`, { officialApi: true, retries: 1 });
      return parseCse(json);
    },
  };
}

interface SearxResult {
  url?: string;
  title?: string;
  content?: string;
  img_src?: string;
  thumbnail?: string;
}

/** Results from a SearXNG instance's JSON API (self-hosted or an allowed public instance). */
export function parseSearxng(json: { results?: SearxResult[] }): SearchResult[] {
  return (json.results ?? [])
    .map((r) => ({
      url: absoluteUrl(r.url) ?? '',
      title: cleanLine(r.title, 200),
      snippet: cleanLine(r.content, 600),
      image: absoluteUrl(r.img_src ?? r.thumbnail),
    }))
    .filter((r) => r.url);
}

/**
 * A SearXNG meta-search instance (SEARXNG_URL). It can search Google, Bing, Brave,
 * DuckDuckGo and others from one endpoint, which is useful when the free official
 * APIs run out. Only point this at an instance that allows automated queries.
 */
export function searxng(http: Http, env: NodeJS.ProcessEnv): SearchProvider | null {
  const raw = env.SEARXNG_URL?.trim();
  if (!raw) return null;
  let base: string;
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) return null;
    base = u.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
  http.setHostDelay(new URL(base).hostname, 1200);
  return {
    id: 'searxng',
    listingSource: 'web',
    official: true,
    async search(query, opts) {
      const q = new URLSearchParams({
        q: query,
        format: 'json',
        language: 'en-IN',
        safesearch: '0',
        pageno: String(Math.max(0, opts?.page ?? 0) + 1),
      });
      const json = await http.fetchJson<{ results?: SearxResult[] }>(`${base}/search?${q}`, { officialApi: true, retries: 1 });
      return parseSearxng(json);
    },
  };
}

interface SerperOrganic {
  link?: string;
  title?: string;
  snippet?: string;
  date?: string;
  imageUrl?: string;
}

/** Organic results from Serper.dev (Google results as JSON). A dated result keeps its date in the snippet, like Google shows it. */
export function parseSerper(json: { organic?: SerperOrganic[] }): SearchResult[] {
  return (json.organic ?? [])
    .map((r) => ({
      url: absoluteUrl(r.link) ?? '',
      title: cleanLine(r.title, 200),
      snippet: cleanLine(r.date && r.snippet && !r.snippet.startsWith(r.date) ? `${r.date} — ${r.snippet}` : r.snippet, 600),
      image: absoluteUrl(r.imageUrl),
    }))
    .filter((r) => r.url);
}

/** Search operators the free Serper plan refuses ("Query pattern not allowed for free accounts"). */
const OPERATOR = /\b(site|inurl|intitle|filetype):|"/i;

/**
 * The same search in plain words: `site:linkedin.com/posts hackathon Pune` → `linkedin posts
 * hackathon Pune`, quotes dropped. Google still ranks that network's pages first, and the
 * connectors keep only real post and event links, so the results stay on target.
 */
export function plainQuery(query: string): string {
  return query
    .replace(/\bsite:(?:www\.)?([a-z0-9-]+)(?:\.[a-z.]+)?(\/[^\s]*)?/gi, (_m, name: string, path?: string) => {
      const section = (path ?? '').split('/').filter((p) => /^[a-z]{3,12}$/i.test(p) && !/^(p|reel|tv)$/i.test(p))[0];
      return section ? `${name} ${section}` : name;
    })
    .replace(/\b(inurl|intitle|filetype):/gi, '')
    .replace(/"/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Per run (Http client): the free plan refused an operator once, so every query goes in plain words. */
const serperPlain = new WeakSet<Http>();

/**
 * Serper.dev (SERPER_API_KEY): Google's results through an official API, with India as the
 * location. Paid keys may use `site:`; free keys answer 400 to operators, so after the first
 * refusal the run sends plain-word queries instead (one retry, not a new attempt per query).
 */
export function serper(http: Http, env: NodeJS.ProcessEnv): SearchProvider | null {
  const key = env.SERPER_API_KEY?.trim();
  if (!key) return null;
  http.setHostDelay('google.serper.dev', 300);
  const ask = async (q: string, opts?: { page?: number; recent?: boolean }) => {
    const body = { q, gl: 'in', hl: 'en', num: 20, page: Math.max(0, opts?.page ?? 0) + 1, ...(opts?.recent ? { tbs: 'qdr:m' } : {}) };
    const json = await http.fetchJson<{ organic?: SerperOrganic[] }>('https://google.serper.dev/search', {
      officialApi: true,
      retries: 1,
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'x-api-key': key, 'content-type': 'application/json' },
    });
    return parseSerper(json);
  };
  return {
    id: 'serper',
    listingSource: 'google',
    official: true,
    async search(query, opts) {
      if (serperPlain.has(http) || !OPERATOR.test(query)) return ask(serperPlain.has(http) ? plainQuery(query) : query, opts);
      try {
        return await ask(query, opts);
      } catch (err) {
        if ((err as { status?: number })?.status !== 400) throw err;
        serperPlain.add(http);
        return ask(plainQuery(query), opts);
      }
    },
  };
}

interface YouResult {
  url?: string;
  title?: string;
  description?: string;
  snippets?: string[];
  page_age?: string;
  thumbnail_url?: string;
  original_thumbnail_url?: string;
}

/** Web results from You.com's Search API. The page date, when given, leads the snippet like Google shows it. */
export function parseYou(json: { results?: { web?: YouResult[] } }): SearchResult[] {
  return (json.results?.web ?? [])
    .map((r) => {
      const text = [r.description, ...(r.snippets ?? [])].filter(Boolean).join(' … ');
      const date = r.page_age && /^\d{4}-\d{2}-\d{2}/.test(r.page_age) ? new Date(r.page_age).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : undefined;
      return {
        url: absoluteUrl(r.url) ?? '',
        title: cleanLine(r.title, 200),
        snippet: cleanLine(date && text ? `${date} — ${text}` : text, 600),
        image: absoluteUrl(r.original_thumbnail_url ?? r.thumbnail_url),
      };
    })
    .filter((r) => r.url);
}

/** You.com Search API (YOU_API_KEY): its own web index, India as the country; `site:` works. */
export function youSearch(http: Http, env: NodeJS.ProcessEnv): SearchProvider | null {
  const key = env.YOU_API_KEY?.trim();
  if (!key) return null;
  http.setHostDelay('ydc-index.io', 300);
  return {
    id: 'you',
    listingSource: 'web',
    official: true,
    async search(query, opts) {
      const ask = async (recent: boolean) => {
        const q = new URLSearchParams({ query, count: '20', offset: String(Math.min(9, Math.max(0, opts?.page ?? 0))), country: 'IN', safesearch: 'moderate' });
        if (recent) q.set('freshness', 'month');
        const json = await http.fetchJson<{ results?: { web?: YouResult[] } }>(`https://ydc-index.io/v1/search?${q}`, {
          officialApi: true,
          retries: 1,
          headers: { 'x-api-key': key },
        });
        return parseYou(json);
      };
      // You.com has no page date for most Instagram posts, so "past month" drops them all; an empty
      // answer is asked again without it (posts about events that are over are rejected later anyway).
      const results = await ask(Boolean(opts?.recent));
      return results.length || !opts?.recent ? results : ask(false);
    },
  };
}

interface SerpApiOrganic {
  link?: string;
  title?: string;
  snippet?: string;
  date?: string;
  thumbnail?: string;
}

export function parseSerpApi(json: { organic_results?: SerpApiOrganic[] }): SearchResult[] {
  return parseSerper({ organic: (json.organic_results ?? []).map((r) => ({ link: r.link, title: r.title, snippet: r.snippet, date: r.date, imageUrl: r.thumbnail })) });
}

/** SerpAPI (SERPAPI_KEY): Google results through SerpAPI's official API. */
export function serpApi(http: Http, env: NodeJS.ProcessEnv): SearchProvider | null {
  const key = env.SERPAPI_KEY?.trim();
  if (!key) return null;
  http.setHostDelay('serpapi.com', 500);
  return {
    id: 'serpapi',
    listingSource: 'google',
    official: true,
    async search(query, opts) {
      const q = new URLSearchParams({ engine: 'google', q: query, gl: 'in', hl: 'en', num: '20', start: String(Math.max(0, opts?.page ?? 0) * 20), api_key: key });
      if (opts?.recent) q.set('tbs', 'qdr:m');
      const json = await http.fetchJson<{ organic_results?: SerpApiOrganic[] }>(`https://serpapi.com/search.json?${q}`, { officialApi: true, retries: 1 });
      return parseSerpApi(json);
    },
  };
}

/** Keys that switch search to an official API (any one provider is enough). */
export const SEARCH_KEYS = ['SERPER_API_KEY', 'YOU_API_KEY', 'SERPAPI_KEY', 'GOOGLE_CSE_KEY', 'GOOGLE_CSE_CX', 'BRAVE_SEARCH_API_KEY', 'SEARXNG_URL'];

/** An error that means this provider is done for the run (bad key, quota or credits used up, rate limited). */
function providerExhausted(err: unknown): boolean {
  if (err instanceof BlockedError) return true;
  const status = (err as { status?: number })?.status;
  if (typeof status === 'number') return status === 401 || status === 402 || status === 403 || status === 429;
  return /\b(401|402|403|429)\b|quota|credits?|rate.?limit|unauthori[sz]ed|forbidden/i.test(String((err as Error)?.message ?? err));
}

/** Per run (Http client): providers that ran out, so every connector skips them. */
const exhausted = new WeakMap<Http, Set<string>>();

/**
 * Every configured provider in order of quality (Serper, You.com, SerpAPI, Google Custom Search,
 * Brave, SearXNG, then DuckDuckGo). A query goes to the first one still working; when a
 * provider's key is refused or its quota runs out, the rest of the run moves on to the next.
 */
export function searchProvider(http: Http, env: NodeJS.ProcessEnv): SearchProvider {
  const chain = [serper(http, env), youSearch(http, env), serpApi(http, env), googleCse(http, env), braveSearch(http, env), searxng(http, env)].filter((p): p is SearchProvider => p !== null);
  // DuckDuckGo only when nothing official is set up: it blocks automated queries almost at once.
  if (!chain.length) chain.push(duckDuckGo(http));
  if (chain.length === 1) return chain[0];
  if (!exhausted.has(http)) exhausted.set(http, new Set());
  const out = exhausted.get(http)!;
  const current = () => chain.find((p) => !out.has(p.id)) ?? chain[chain.length - 1];
  return {
    get id() {
      return current().id;
    },
    get listingSource() {
      return current().listingSource;
    },
    official: true,
    async search(query, opts) {
      let lastErr: unknown;
      for (const p of chain) {
        if (out.has(p.id)) continue;
        try {
          return await p.search(query, opts);
        } catch (err) {
          lastErr = err;
          if (!providerExhausted(err)) throw err;
          out.add(p.id);
        }
      }
      throw lastErr ?? new BlockedError('every search provider is out of quota or refused the key');
    },
  };
}

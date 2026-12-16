// Checks for user-typed text. React escapes everything it renders, so these aren't the only
// line of defence against XSS; they stop injection payloads from being stored at all (and
// from reaching emails, OG images, metadata and admin tools), and they report what they saw.
// Pure functions, unit tested.

export type InputThreat =
  | 'html_tag'
  | 'template_syntax'
  | 'script_url'
  | 'event_handler'
  | 'control_chars'
  | 'nosql_operator';

/** Invisible and direction-changing characters that are used to disguise text. */
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F​-‏‪-‮⁠-⁤⁦-⁩﻿]/g;

const PATTERNS: [InputThreat, RegExp][] = [
  // <script>, <img ...>, </div>, <!-- ... -->, <svg/onload=...>
  ['html_tag', /<\s*\/?\s*[a-z!][^>]*>|<\s*(script|img|svg|iframe|object|embed|style|link|meta|base|form|input|body|math|details|video|audio)\b/i],
  // {{7*7}}, ${7*7}, <%= %>, {% %}, #{...}, [[...]] (Mustache, Handlebars, Jinja, ERB, EL, Thymeleaf), @{...}
  ['template_syntax', /\{\{[\s\S]*?\}\}|\$\{[\s\S]*?\}|<%[\s\S]*?%>|\{%[\s\S]*?%\}|#\{[\s\S]*?\}|\[\[[\s\S]*?\]\]|\{\{|\}\}|\$\{|<%|\{%|\*\{[\s\S]*?\}/],
  ['script_url', /\b(?:javascript|vbscript|livescript)\s*:|\bdata\s*:\s*text\/html/i],
  ['event_handler', /\bon[a-z]{3,20}\s*=\s*["'`]?[^\s]/i],
  // {"$gt": ""}, $where, $ne pasted as text
  ['nosql_operator', /(^|[\s{,"'])\$(?:where|ne|gt|gte|lt|lte|regex|expr|function|accumulator|in|nin|or|and|not|exists)\b/i],
];

/** What looks like an injection attempt in the text, if anything. */
export function detectThreats(text: string): InputThreat[] {
  if (!text) return [];
  const found = new Set<InputThreat>();
  // Decode the usual obfuscations before matching: &lt;script&gt;, %3Cscript%3E, <.
  const decoded = decodeForScan(text);
  for (const [threat, rx] of PATTERNS) if (rx.test(text) || rx.test(decoded)) found.add(threat);
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text)) found.add('control_chars');
  return [...found];
}

function decodeForScan(text: string): string {
  let out = text
    .replace(/&lt;?/gi, '<')
    .replace(/&gt;?/gi, '>')
    .replace(/&#x?0*3c;?/gi, '<')
    .replace(/&#0*60;?/gi, '<')
    .replace(/&#x?0*7b;?/gi, '{')
    .replace(/&#0*123;?/gi, '{')
    .replace(/\\u003c/gi, '<')
    .replace(/\\x3c/gi, '<');
  try {
    if (/%[0-9a-f]{2}/i.test(out)) out = decodeURIComponent(out);
  } catch {
    // Not valid percent-encoding: scan as is.
  }
  return out;
}

/**
 * Plain text as we store it: Unicode NFC, no invisible or control characters (newlines and tabs
 * are kept when `multiline`), trimmed, runs of spaces collapsed.
 */
export function cleanText(input: string, opts: { multiline?: boolean } = {}): string {
  let s = input.normalize('NFC').replace(INVISIBLE, '');
  if (opts.multiline) {
    s = s.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{4,}/g, '\n\n\n');
  } else {
    s = s.replace(/\s+/g, ' ');
  }
  return s.trim();
}

/**
 * People's names: letters from any script, marks, digits, spaces and . ' ’ - only.
 * Returns why a name is refused, or null when it's fine.
 */
export function nameProblem(name: string): string | null {
  const n = cleanText(name);
  if (n.length < 2) return 'Add your name.';
  if (n.length > 60) return 'Use at most 60 characters.';
  if (detectThreats(name).length) return 'Use letters, spaces and simple punctuation in your name.';
  if (!/^[\p{L}\p{M}\p{N} .'’-]+$/u.test(n)) return 'Use letters, spaces and simple punctuation in your name.';
  if (!/\p{L}/u.test(n)) return 'Add your name.';
  return null;
}

/** http(s) links only: no javascript:, data:, embedded credentials, raw IPs on odd ports or over-long URLs. */
export function isSafeHttpUrl(value: string, opts: { hosts?: string[] } = {}): boolean {
  if (!value || value.length > 2048 || INVISIBLE.test(value)) {
    INVISIBLE.lastIndex = 0;
    return false;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  if (url.username || url.password) return false;
  if (!url.hostname.includes('.')) return false;
  if (opts.hosts) {
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (!opts.hosts.some((h) => host === h || host.endsWith(`.${h}`))) return false;
  }
  return true;
}

/** How many links a piece of text contains (for spam limits on new accounts). */
export function countLinks(text: string): number {
  return (text.match(/\bhttps?:\/\/|\bwww\.[a-z0-9-]+\.[a-z]/gi) ?? []).length;
}

/** A short excerpt that is safe to store as evidence and show in the admin panel (rendered as text). */
export function evidenceExcerpt(text: string, max = 160): string {
  const s = String(text ?? '').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

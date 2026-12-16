// Sign-up risk scoring. A score never blocks on its own (names like "QA" are real); it flags
// the account for review and gives it stricter new-account limits. Pure function, unit tested.

export interface RiskInput {
  name: string;
  email: string;
  /** Sign-ups from the same IP in the last 24 hours (pending and completed). */
  recentFromIp?: number;
  /** Sign-ups from the same /24 or /48 in the last 24 hours. */
  recentFromPrefix?: number;
  /** Sign-ups from the same browser (FingerprintJS visitor id) in the last 24 hours. */
  recentFromDevice?: number;
  /** Whether the browser sent a device signal at all (scripts calling the API directly don't). */
  hasDevice?: boolean;
  userAgent?: string | null;
}

export interface Risk {
  score: number;
  reasons: string[];
}

/** Names seen in the probing campaign, plus generic test/probe words. */
const PROBE_WORDS = /\b(probe|tpl|tmpl|template|payload|xss|ssti|sqli|inject|pentest|qa\s*test|test\s*user|asdf|qwerty|lorem)\b/i;
const MARKER = /^hf[\s_-]?[a-z0-9]{0,4}\d[a-z0-9]*\b|^hf(mark|tpl|alpha|test|probe)/i;
const HEXISH = /\b[0-9a-f]{4,}\b/i;

export function registrationRisk(input: RiskInput): Risk {
  const reasons: string[] = [];
  let score = 0;
  const add = (points: number, reason: string) => {
    score += points;
    reasons.push(reason);
  };
  const name = input.name.trim();
  const local = input.email.split('@')[0] ?? '';

  if (PROBE_WORDS.test(name)) add(40, 'probe_name');
  if (MARKER.test(name.replace(/\s+/g, ''))) add(35, 'marker_name');
  if (HEXISH.test(name) && /\d/.test(name)) add(15, 'random_token_in_name');
  if (/^[A-Z0-9\s]{2,}$/.test(name) && /\d/.test(name)) add(10, 'caps_digits_name');
  if (name.split(/\s+/).some((w) => w.length === 1) && /\d/.test(name)) add(5, 'fragment_name');
  // Long runs of consonants or digits in the mailbox name: machine-generated.
  if (/[bcdfghjklmnpqrstvwxz]{6,}/i.test(local) || /\d{6,}/.test(local)) add(10, 'random_mailbox');
  if (/(probe|test|qa|tpl|xss|hfmark)/i.test(local)) add(15, 'probe_mailbox');
  if ((input.recentFromIp ?? 0) >= 3) add(Math.min(40, 10 * ((input.recentFromIp ?? 0) - 2)), 'many_signups_same_ip');
  if ((input.recentFromPrefix ?? 0) >= 6) add(15, 'many_signups_same_network');
  if ((input.recentFromDevice ?? 0) >= 2) add(Math.min(45, 15 * ((input.recentFromDevice ?? 0) - 1)), 'many_signups_same_device');
  // Blockers can stop the device check, so a missing signal only counts a little.
  if (input.hasDevice === false) add(10, 'no_device_signal');
  const ua = input.userAgent ?? '';
  if (!ua || /curl|wget|python|httpie|go-http|node-fetch|axios|postman|insomnia|headless|phantom|selenium|playwright|puppeteer/i.test(ua)) add(30, 'automation_user_agent');

  return { score: Math.min(100, score), reasons };
}

/** At or above this, the account is flagged for review and gets the strictest new-account limits. */
export const HIGH_RISK = 50;

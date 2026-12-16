// Sign-in wall for signed-out visitors: after FREE_CLICKS clicks anywhere on the site, a sign-in
// dialog covers the page and stays (across pages and reloads) until the visitor signs in.
// This is a product gate, not a security boundary: everything private is already enforced by the
// server, which only accepts a valid, verified session.

export const FREE_CLICKS = 3;
const CLICKS_KEY = 'hf-gate-clicks';
const REQUIRED_KEY = 'hf-gate-required';

/** Pages that must stay usable without an account: signing in, recovering it, and the legal pages. */
const EXEMPT = [/^\/login(\/|$)/, /^\/signup(\/|$)/, /^\/verify-email(\/|$)/, /^\/forgot-password(\/|$)/, /^\/reset-password(\/|$)/, /^\/privacy(\/|$)/, /^\/terms(\/|$)/, /^\/admin(\/|$)/, /^\/api(\/|$)/];

export function isExemptPath(pathname: string): boolean {
  return EXEMPT.some((re) => re.test(pathname));
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function store(): Store | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null; // storage disabled (some private modes)
  }
}

export function isGateRequired(s: Store | null = store()): boolean {
  return s?.getItem(REQUIRED_KEY) === '1';
}

/** Counts one click. Returns true when this click uses up the free clicks (the wall goes up). */
export function recordGateClick(s: Store | null = store(), memory = { n: 0 }): boolean {
  if (isGateRequired(s)) return true;
  let n: number;
  if (s) {
    n = (Number.parseInt(s.getItem(CLICKS_KEY) ?? '0', 10) || 0) + 1;
    s.setItem(CLICKS_KEY, String(n));
  } else {
    n = ++memory.n; // no storage: count for this page view only
  }
  if (n < FREE_CLICKS) return false;
  s?.setItem(REQUIRED_KEY, '1');
  return true;
}

/** Called once the visitor is signed in. */
export function clearGate(s: Store | null = store()): void {
  s?.removeItem(CLICKS_KEY);
  s?.removeItem(REQUIRED_KEY);
}

/**
 * Analytics consent, wired to Google Consent Mode v2 and PostHog's opt-in/opt-out.
 *
 * The choice lives in localStorage ("granted" or "denied") and is read by the inline loader in
 * components/analytics/GoogleTagManager.tsx (before GTM starts), by lib/posthog.ts on client
 * startup, and by the banner. Keep CONSENT_KEY in sync with the literal in the GTM loader — it
 * runs before any module loads.
 *
 * GTM is only injected after "granted". Until then the page defines the data layer and sends
 * `consent default: denied`, so no Google script or cookie exists. PostHog starts opted out with
 * no stored data. Declining later wipes Google Analytics cookies and PostHog storage as well.
 */

import { disablePostHog, enablePostHog } from './posthog';
import { browserOptedOut as optedOut, CONSENT_KEY as STORAGE_KEY, isAdminPath } from './visitor';

// Re-exported for existing callers; the literal also lives in the GTM head loader and
// lib/posthog.ts reads it through this shared module.
export const CONSENT_KEY = STORAGE_KEY;
export const browserOptedOut = optedOut;

/** Window event used by the footer's "Cookie settings" button to reopen the banner. */
export const CONSENT_EVENT = 'hf:consent-open';

export type ConsentChoice = 'granted' | 'denied';

declare global {
  interface Window {
    /** Defined by the head loader: injects gtm.js once. Returns false when it was already loaded. */
    __hfLoadGtm?: () => boolean;
  }
}

/** The stored choice, or null when the visitor has not answered yet. */
export function readConsent(): ConsentChoice | null {
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

/** Consent Mode signals. We only run analytics, so advertising stays denied in every case. */
function signals(choice: ConsentChoice) {
  return {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: choice === 'granted' ? 'granted' : 'denied',
  };
}

const GOOGLE_COOKIE = /^(_ga|_ga_.*|_gid|_gat.*|_gcl_.*|_gac_.*)$/;

/** Remove Google Analytics cookies, including the domain-scoped ones set by GA4. */
export function clearAnalyticsCookies(): void {
  try {
    const host = window.location.hostname.replace(/^www\./, '');
    const names = document.cookie
      .split(';')
      .map((pair) => pair.split('=')[0]?.trim())
      .filter((name): name is string => Boolean(name) && GOOGLE_COOKIE.test(name));
    for (const name of names) {
      for (const domain of ['', host, `.${host}`]) {
        document.cookie = `${name}=; Max-Age=0; Path=/${domain ? `; Domain=${domain}` : ''}`;
      }
    }
  } catch {
    // Cookies may be blocked entirely; nothing to remove then.
  }
}

/** Save and apply a choice to GTM and PostHog. Returns true when this call is what loaded GTM. */
export function applyConsent(choice: ConsentChoice): boolean {
  try {
    window.localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    // Private mode with storage disabled: the choice lasts this page view only.
  }
  window.gtag?.('consent', 'update', signals(choice));
  if (choice === 'granted') {
    enablePostHog();
    return window.__hfLoadGtm?.() ?? false;
  }
  disablePostHog();
  clearAnalyticsCookies();
  return false;
}

/** True where the banner should stay out of the way: admin pages and opted-out browsers. */
export function consentBannerHidden(pathname: string): boolean {
  return isAdminPath(pathname) || browserOptedOut();
}

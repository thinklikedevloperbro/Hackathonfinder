/**
 * Google Tag Manager (container GTM-KQSD8NWJ) for the public site.
 *
 * The container is loaded by components/analytics/GoogleTagManager.tsx from app/layout.tsx, so
 * every page gets it exactly once. Route changes in the App Router do not reload the page, so
 * GtmPageViews pushes a `page_view` event into the data layer on each navigation; see
 * docs/analytics.md for the matching GA4 tags in GTM.
 *
 * Nothing is loaded from /admin, or when the browser sends Do Not Track / Global Privacy Control.
 */

const FALLBACK_GTM_ID = 'GTM-KQSD8NWJ';

/** The container id. Public by design (it is visible in the page source); override with NEXT_PUBLIC_GTM_ID. */
export const GTM_ID = (() => {
  const id = (process.env.NEXT_PUBLIC_GTM_ID || FALLBACK_GTM_ID).trim().toUpperCase();
  return /^GTM-[A-Z0-9]{4,}$/.test(id) ? id : FALLBACK_GTM_ID;
})();

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    /** Set by the head loader once GTM is on the page, so we never push to a data layer nobody reads. */
    __hfGtm?: boolean;
  }
}

export type AnalyticsValue = string | number | boolean | undefined;

/** True for the admin panel, where the tracker and Google Tag Manager stay off. */
export const isAdminPath = (path: string) => /^\/admin(\/|$)/.test(path);

/**
 * Push one event into the GTM data layer. Trigger it in GTM with a Custom Event trigger whose
 * name matches `event`, then forward the parameters to GA4.
 *
 *   track('hackathon_saved', { hackathon: h.slug, source: 'card' });
 */
export function track(event: string, params: Record<string, AnalyticsValue> = {}): void {
  if (typeof window === 'undefined' || !window.__hfGtm) return;
  const payload: Record<string, unknown> = { event };
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) payload[key] = value;
  }
  (window.dataLayer ||= []).push(payload);
}

/** A page view for the current route. GA4 reads page_location and page_title. */
export function pageView(pathname: string): void {
  if (typeof window === 'undefined') return;
  track('page_view', {
    page_path: pathname,
    page_location: window.location.href,
    page_title: document.title,
    page_referrer: document.referrer || undefined,
  });
}

/**
 * Analytics helpers for the public site.
 *
 * Google Tag Manager (container GTM-KQSD8NWJ) is loaded by components/analytics/GoogleTagManager.tsx
 * from app/layout.tsx, so every page gets it exactly once. Route changes in the App Router do not
 * reload the page, so GtmPageViews pushes a `page_view` event into the data layer on each navigation;
 * see docs/analytics.md for the matching GA4 tags in GTM.
 *
 * PostHog mirrors custom events and pageviews; see lib/posthog.ts. Nothing is loaded from /admin,
 * or when the browser sends Do Not Track / Global Privacy Control.
 */

import { capturePostHog } from './posthog';
import { isAdminPath as isAdmin } from './visitor';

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

/** True for the admin panel, where all analytics stay off. */
export const isAdminPath = isAdmin;

/**
 * Push one event into the GTM data layer and send it to PostHog. In GTM, trigger a Custom Event
 * with the same name and forward the parameters to GA4. `page_view` is handled by the dedicated
 * `$pageview` call in lib/posthog.ts, so it is not duplicated here.
 *
 *   track('hackathon_saved', { hackathon: h.slug, source: 'card' });
 */
export function track(event: string, params: Record<string, AnalyticsValue> = {}): void {
  if (typeof window === 'undefined') return;
  if (event !== 'page_view') capturePostHog(event, params);
  if (!window.__hfGtm) return;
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

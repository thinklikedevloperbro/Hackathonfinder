/**
 * PostHog browser analytics for the public site.
 *
 * Initialised from src/instrumentation-client.ts, which Next.js runs before React hydrates.
 * The SDK starts opted out: nothing is captured and no PostHog cookie/localStorage entry is
 * written until the visitor accepts analytics in the consent banner. The same banner calls
 * enablePostHog() / disablePostHog(), so GTM and PostHog follow one choice (`hf_consent`).
 *
 * PostHog's own pageviews and pageleaves are off: GtmPageViews pushes the GTM page_view and
 * components/analytics/PostHog.tsx sends one `$pageview` per App Router navigation. Custom
 * events go through lib/analytics.ts `track()`, which forwards them to both tools.
 *
 * Like the rest of our analytics, PostHog never runs on /admin or for browsers that send
 * Do Not Track / Global Privacy Control.
 */

import posthog from 'posthog-js';
import { browserOptedOut, CONSENT_KEY, isAdminPath } from './visitor';

const TOKEN = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
const HOST = (process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com').trim();

type Consent = 'granted' | 'denied' | null;
type Property = string | number | boolean | undefined;

/** Guards against the same `$pageview` being sent twice (React Strict Mode, consent re-apply). */
let lastPageView: string | null = null;

function storedConsent(): Consent {
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

function shouldSkip(): boolean {
  return typeof window !== 'undefined' && (isAdminPath(window.location.pathname) || browserOptedOut());
}

function canCapture(): boolean {
  return Boolean(TOKEN && typeof window !== 'undefined' && posthog.__loaded && !shouldSkip() && storedConsent() === 'granted' && posthog.is_capturing());
}

/** Called once by instrumentation-client.ts before the app renders. */
export function initPostHog(): void {
  if (typeof window === 'undefined' || !TOKEN || posthog.__loaded || shouldSkip()) return;

  posthog.init(TOKEN, {
    api_host: HOST,
    defaults: '2026-08-30',
    // We send pageviews ourselves on App Router navigations, and only after consent.
    capture_pageview: false,
    capture_pageleave: false,
    // Cliches and other interactions are useful, but not on the admin panel.
    autocapture: { url_ignorelist: [/\/admin(?:\/|$|\?)/] },
    // The consent banner covers analytics, not session replay. We don't use feature flags or
    // surveys, so keep the SDK from making any API calls other than event ingestion — including
    // before consent.
    disable_session_recording: true,
    advanced_disable_flags: true,
    disable_external_dependency_loading: true,
    respect_dnt: true,
    opt_out_capturing_by_default: true,
    opt_out_persistence_by_default: true,
    person_profiles: 'identified_only',
    // Belt and braces: even a queued event can't leave the browser from an admin/opted-out page.
    before_send: (event) => (shouldSkip() ? null : event),
  });

  // A returning visitor who already accepted: start capturing without a second `$opt_in` event.
  if (storedConsent() === 'granted') posthog.opt_in_capturing({ captureEventName: false });
}

/** Apply an "Accept analytics" choice. Safe to call on every page load. */
export function enablePostHog(): void {
  if (typeof window === 'undefined' || !TOKEN || shouldSkip()) return;
  if (!posthog.__loaded) initPostHog();
  // A fresh opt-in (including after a withdrawal) deserves a fresh pageview.
  lastPageView = null;
  posthog.opt_in_capturing({ captureEventName: false });
}

/** Apply a "Decline" / withdrawal: stop capturing and remove anything PostHog stored. */
export function disablePostHog(): void {
  if (typeof window !== 'undefined' && posthog.__loaded) posthog.opt_out_capturing();
  clearPostHogStorage();
  lastPageView = null;
}

/** Remove PostHog cookies and local storage keys on the current host. */
function clearPostHogStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith('ph_') || key.startsWith('__ph_opt_in_out_')) window.localStorage.removeItem(key);
    }
    const host = window.location.hostname.replace(/^www\./, '');
    const names = document.cookie
      .split(';')
      .map((pair) => pair.split('=')[0]?.trim())
      .filter((name): name is string => Boolean(name) && (name.startsWith('ph_') || name.startsWith('__ph_opt_in_out_')));
    for (const name of names) {
      for (const domain of ['', host, `.${host}`]) {
        document.cookie = `${name}=; Max-Age=0; Path=/${domain ? `; Domain=${domain}` : ''}`;
      }
    }
  } catch {
    // Storage may be blocked entirely; there is nothing to remove then.
  }
}

/** One `$pageview` per route (query-string changes are not new pages). */
export function posthogPageView(path: string): void {
  if (!canCapture() || !path || lastPageView === path) return;
  lastPageView = path;
  posthog.capture('$pageview', {
    page_path: path,
    page_location: window.location.href,
    page_title: document.title,
    page_referrer: document.referrer || undefined,
  });
}

/** Forward a custom event from lib/analytics.ts `track()` to PostHog. */
export function capturePostHog(event: string, params: Record<string, Property> = {}): void {
  if (!canCapture()) return;
  const properties: Record<string, Property> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) properties[key] = value;
  }
  posthog.capture(event, properties);
}

/** Tie events to the account id when someone signs in. Never sends their email. */
export function identifyPostHog(id: string, properties: Record<string, string> = {}): void {
  if (!canCapture()) return;
  posthog.identify(id, properties);
}

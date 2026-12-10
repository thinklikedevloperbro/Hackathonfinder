/**
 * PostHog browser analytics and session replay for the public site.
 *
 * Initialised from src/instrumentation-client.ts, which Next.js runs before React hydrates.
 * The SDK is not loaded at all until the visitor accepts analytics in the consent banner (or a
 * returning visitor has already accepted): no remote-config request, recorder script, cookie,
 * localStorage entry, event or replay snapshot exists before consent. The banner calls
 * enablePostHog() / disablePostHog(), so GTM and PostHog follow one choice (`hf_consent`).
 * Withdrawing consent stops recording and discards buffered replay data.
 *
 * Session replay needs three things the previous config switched off:
 *  - `advanced_disable_flags` must be false, because replay settings arrive in the remote config;
 *  - `disable_external_dependency_loading` must be false, because the rrweb recorder is loaded
 *    lazily from PostHog's asset host;
 *  - `disable_session_recording` must be false.
 * Project-side replay controls (sampling, linked flags, URL/event triggers) still apply: we do
 * not pass overrides to startSessionRecording(). Feature flags and surveys stay off so the only
 * additional requests are the remote config and the recorder script.
 *
 * PostHog's own pageviews and pageleaves are off: GtmPageViews pushes the GTM page_view and
 * components/analytics/PostHog.tsx sends one `$pageview` per App Router navigation. Custom
 * events go through lib/analytics.ts `track()`, which forwards them to both tools.
 *
 * Like the rest of our analytics, PostHog never runs on /admin or for browsers that send
 * Do Not Track / Global Privacy Control. Navigating into /admin stops replay; navigating back
 * resumes it.
 *
 * The SDK (~125 KB gzipped) is a separate download, fetched only once consent is granted. Imported
 * statically it shipped with every page to every visitor, and a phone could not respond to taps
 * until it had arrived. Calls made while it downloads (the first pageview, identify, events) wait
 * in `waiting` and run once it has started, each re-checking consent at that moment.
 */

import type { PostHog } from 'posthog-js';
import { browserOptedOut, CONSENT_KEY, isAdminPath } from './visitor';

const TOKEN = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
const HOST = (process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com').trim();

type Consent = 'granted' | 'denied' | null;
type Property = string | number | boolean | undefined;

/** Guards against the same `$pageview` being sent twice (React Strict Mode, consent re-apply). */
let lastPageView: string | null = null;

/** Kept only in memory so re-accepting consent can restart replay without a full reload. */
let pendingRemoteConfig: unknown;

/** The SDK once downloaded; null before consent. */
let posthog: PostHog | null = null;
let download: Promise<PostHog | null> | null = null;
/** Calls made after consent but before the SDK has started; run (in order) once it has. */
let waiting: Array<() => void> = [];

function loadSdk(): Promise<PostHog | null> {
  download ??= import('posthog-js').then(
    (module) => (posthog = module.default),
    () => {
      // Offline or blocked by an extension: allow a retry on the next consent or navigation.
      download = null;
      return null;
    }
  );
  return download;
}

/** Run `fn` now if PostHog is running, or once it has started if the visitor has consented. */
function whenStarted(fn: () => void): void {
  if (posthog?.__loaded) return fn();
  if (TOKEN && typeof window !== 'undefined' && storedConsent() === 'granted' && !shouldSkip() && waiting.length < 50) waiting.push(fn);
}

function storedConsent(): Consent {
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

function shouldSkipPath(path: string): boolean {
  return isAdminPath(path) || browserOptedOut();
}

function shouldSkip(): boolean {
  return typeof window !== 'undefined' && shouldSkipPath(window.location.pathname);
}

function canCapture(): boolean {
  return Boolean(TOKEN && typeof window !== 'undefined' && posthog?.__loaded && !shouldSkip() && storedConsent() === 'granted' && posthog.is_capturing());
}

function restoreRemoteConfig(): void {
  if (pendingRemoteConfig === undefined || !posthog?.__loaded) return;
  posthog.register({ $session_recording_remote_config: pendingRemoteConfig });
  pendingRemoteConfig = undefined;
}

/** Called by instrumentation-client.ts before the app renders, and again whenever consent is given. */
export function initPostHog(): void {
  if (typeof window === 'undefined' || !TOKEN || posthog?.__loaded || shouldSkip()) return;
  // Never talk to PostHog before consent, not even to download the SDK.
  if (storedConsent() !== 'granted') return;

  void loadSdk().then((sdk) => {
    // The choice can change, or the visitor can move into /admin, while the SDK downloads.
    if (!sdk || !TOKEN || sdk.__loaded || shouldSkip() || storedConsent() !== 'granted') return;
    start(sdk, TOKEN);
    const queued = waiting;
    waiting = [];
    for (const fn of queued) fn();
  });
}

function start(sdk: PostHog, token: string): void {
  sdk.init(token, {
    api_host: HOST,
    defaults: '2026-08-30',
    // We send pageviews ourselves on App Router navigations, and only after consent.
    capture_pageview: false,
    capture_pageleave: false,
    // Cliches and other interactions are useful, but not on the admin panel.
    autocapture: { url_ignorelist: [/\/admin(?:\/|$|\?)/] },
    // Session replay reads its enablement, sampling and masking rules from remote config.
    advanced_disable_flags: false,
    // We don't use flags or surveys for this site; remote config still loads for replay.
    advanced_disable_feature_flags: true,
    disable_surveys: true,
    disable_conversations: true,
    disable_product_tours: true,
    // The recorder is a lazily loaded external script; blocking it blocks replay entirely.
    disable_external_dependency_loading: false,
    // Explicitly on: this is the setting that actually enables session replay.
    disable_session_recording: false,
    // Input values are masked (the SDK default), plus anything marked in the markup. Use
    // data-ph-mask on rendered text and data-ph-block on whole elements that must not be recorded.
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '[data-ph-mask]',
      blockSelector: '[data-ph-block]',
    },
    respect_dnt: true,
    opt_out_capturing_by_default: true,
    opt_out_persistence_by_default: true,
    person_profiles: 'identified_only',
    // Belt and braces: even a queued event can't leave the browser from an admin/opted-out page.
    before_send: (event) => (shouldSkip() ? null : event),
  });

  // A returning visitor who already accepted: start capturing without a second `$opt_in` event.
  sdk.opt_in_capturing({ captureEventName: false });
}

/** Apply an "Accept analytics" choice. Safe to call on every page load. */
export function enablePostHog(): void {
  if (typeof window === 'undefined' || !TOKEN || shouldSkip()) return;
  // A fresh opt-in (including after a withdrawal) deserves a fresh pageview.
  lastPageView = null;
  initPostHog();
  whenStarted(() => {
    if (!posthog || storedConsent() !== 'granted' || shouldSkip()) return;
    restoreRemoteConfig();
    if (!posthog.is_capturing()) posthog.opt_in_capturing({ captureEventName: false });
    // Replay starts on opt-in once remote config arrives; this also resumes it after /admin.
    if (!posthog.sessionRecordingStarted()) posthog.startSessionRecording();
  });
}

/** Apply a "Decline" / withdrawal: stop capturing and remove anything PostHog stored. */
export function disablePostHog(): void {
  waiting = [];
  if (typeof window !== 'undefined' && posthog?.__loaded) {
    // Keep the replay config in memory only, so re-accepting can restart without a reload.
    if (pendingRemoteConfig === undefined) pendingRemoteConfig = posthog.get_property('$session_recording_remote_config');
    if (posthog.sessionRecordingStarted()) posthog.stopSessionRecording();
    posthog.opt_out_capturing();
  }
  clearPostHogStorage();
  lastPageView = null;
}

/** Keep replay in step with App Router navigations into /admin and back out again. */
export function syncPostHogForPath(path: string): void {
  if (typeof window === 'undefined' || !TOKEN || !path || storedConsent() !== 'granted') return;
  if (shouldSkipPath(path)) {
    if (posthog?.__loaded && posthog.sessionRecordingStarted()) posthog.stopSessionRecording();
    return;
  }
  if (!posthog?.__loaded) {
    initPostHog();
    return;
  }
  if (posthog.is_capturing() && !posthog.sessionRecordingStarted()) posthog.startSessionRecording();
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
  if (typeof window === 'undefined' || !path) return;
  // Read now: if this waits for the SDK, the visitor may have moved on by the time it runs.
  const properties = {
    page_path: path,
    page_location: window.location.href,
    page_title: document.title,
    page_referrer: document.referrer || undefined,
  };
  whenStarted(() => {
    if (!canCapture() || lastPageView === path) return;
    lastPageView = path;
    posthog!.capture('$pageview', properties);
  });
}

/** Forward a custom event from lib/analytics.ts `track()` to PostHog. */
export function capturePostHog(event: string, params: Record<string, Property> = {}): void {
  const properties: Record<string, Property> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) properties[key] = value;
  }
  whenStarted(() => {
    if (canCapture()) posthog!.capture(event, properties);
  });
}

/** Tie events to the account id when someone signs in. Never sends their email. */
export function identifyPostHog(id: string, properties: Record<string, string> = {}): void {
  whenStarted(() => {
    if (canCapture()) posthog!.identify(id, properties);
  });
}

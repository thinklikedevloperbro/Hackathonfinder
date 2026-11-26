/**
 * Visitor rules shared by every analytics integration (first-party Tracker, GTM and PostHog).
 * Keep these in one place so "don't measure admins or opted-out browsers" means the same thing
 * everywhere. Safe to import from both server and client code.
 */

/** The analytics consent choice in localStorage. Owned here so GTM and PostHog read the same key. */
export const CONSENT_KEY = 'hf_consent';

/** True for the admin panel, where analytics stays off. */
export const isAdminPath = (path: string) => /^\/admin(\/|$)/.test(path);

/** True when the browser asks not to be tracked (Do Not Track or Global Privacy Control). */
export function browserOptedOut(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  const win = window as Window & { doNotTrack?: string };
  return (
    nav.globalPrivacyControl === true ||
    nav.doNotTrack === '1' ||
    nav.doNotTrack === 'yes' ||
    win.doNotTrack === '1' ||
    nav.msDoNotTrack === '1'
  );
}

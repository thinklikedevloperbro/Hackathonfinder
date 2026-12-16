'use client';

// A device signal for abuse protection, from the open-source FingerprintJS library (MIT).
// Loaded only on the sign-up, sign-in, code and password-reset forms, never for tracking or
// analytics, with its usage-statistics request turned off (monitoring: false), so nothing is
// sent to fingerprint.com. The server stores only a keyed hash of the id. A determined bot can
// change it, so it is one risk signal among several (rate limits, email checks, the sign-up trap field).

let pending: Promise<string | undefined> | null = null;

async function compute(): Promise<string | undefined> {
  const { default: FingerprintJS } = await import('@fingerprintjs/fingerprintjs');
  const agent = await FingerprintJS.load({ monitoring: false });
  const { visitorId } = await agent.get();
  return /^[A-Za-z0-9]{8,64}$/.test(visitorId) ? visitorId : undefined;
}

/** The browser's visitor id, or undefined if it can't be worked out within a second and a half. */
export function getDeviceId(): Promise<string | undefined> {
  if (typeof window === 'undefined') return Promise.resolve(undefined);
  pending ??= compute().catch(() => {
    pending = null;
    return undefined;
  });
  return Promise.race([pending, new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 1500))]);
}

/** Starts the work early (e.g. when a form mounts), so the id is ready by the time it's submitted. */
export function warmDeviceId(): void {
  void getDeviceId();
}

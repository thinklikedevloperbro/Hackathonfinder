// Next.js 15.3+ runs this on the client before React hydrates, so a returning visitor who
// already accepted analytics starts PostHog (and session replay) before the first render.
// Without stored consent the SDK is not loaded at all; see src/lib/posthog.ts for the rules
// (no /admin, no DNT/GPC, masked inputs).

import { initPostHog } from './lib/posthog';

initPostHog();

// Next.js 15.3+ runs this on the client before React hydrates, so for a returning visitor who
// already accepted analytics the PostHog SDK starts downloading before the first render.
// Without stored consent the SDK is not downloaded at all; see src/lib/posthog.ts for the rules
// (no /admin, no DNT/GPC, masked inputs).

import { initPostHog } from './lib/posthog';

initPostHog();

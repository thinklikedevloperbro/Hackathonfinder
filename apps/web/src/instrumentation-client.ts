// Next.js 15.3+ runs this on the client before React hydrates, so PostHog sees the first
// page view and the earliest interactions. The SDK starts opted out and is only enabled by
// the consent banner; see src/lib/posthog.ts for the rules (no /admin, no DNT/GPC).

import { initPostHog } from './lib/posthog';

initPostHog();

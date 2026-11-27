'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { identifyPostHog, posthogPageView, syncPostHogForPath } from '@/lib/posthog';

/**
 * PostHog pageviews, session-replay routing and signed-in identity, mounted once inside
 * Providers (which has the SessionProvider). The SDK itself is initialised earlier, in
 * src/instrumentation-client.ts; nothing here sends anything until consent is accepted.
 */
export default function PostHog() {
  const pathname = usePathname();
  const { data: session } = useSession();

  useEffect(() => {
    if (!pathname) return;
    // Replay must stop on /admin and resume when the visitor comes back to the public site.
    syncPostHogForPath(pathname);
    // Let Next.js commit the new <title> before reading it, same as GtmPageViews.
    const timer = window.setTimeout(() => posthogPageView(pathname), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  const user = session?.user;
  useEffect(() => {
    if (!user) return;
    // Account id only (never email or name), so events from a signed-in visit stay coherent.
    identifyPostHog(user.id, { handle: user.handle, role: user.role });
  }, [user?.id, user?.handle, user?.role]);

  return null;
}

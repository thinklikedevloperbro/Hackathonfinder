'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { applyConsent, CONSENT_EVENT, consentBannerHidden, readConsent, type ConsentChoice } from '@/lib/consent';
import { pageView } from '@/lib/analytics';
import { posthogPageView } from '@/lib/posthog';

/**
 * Analytics consent banner. Google Tag Manager is not loaded until the visitor accepts, and
 * the choice can be changed later from the "Cookie settings" button in the footer.
 */
export default function ConsentBanner() {
  const pathname = usePathname() ?? '/';
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<ConsentChoice | null>(null);

  // Show the first time (no stored choice); keep it open across client-side navigations, and
  // never on admin pages or for browsers that send Do Not Track / Global Privacy Control.
  useEffect(() => {
    if (consentBannerHidden(pathname)) {
      setOpen(false);
      return;
    }
    const saved = readConsent();
    setChoice(saved);
    setOpen((wasOpen) => wasOpen || saved === null);
  }, [pathname]);

  // "Cookie settings" in the footer reopens it even when a choice is already stored.
  useEffect(() => {
    const reopen = () => setOpen(true);
    window.addEventListener(CONSENT_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_EVENT, reopen);
  }, []);

  function choose(next: ConsentChoice) {
    setChoice(next);
    setOpen(false);
    const gtmStarted = applyConsent(next);
    // Count the page the visitor is on as its first view in each tool that just started.
    if (next === 'granted') posthogPageView(window.location.pathname);
    if (gtmStarted) pageView(window.location.pathname);
  }

  if (!open) return null;

  return (
    // The strip spans the screen but only the card takes clicks; the page either side of it stays usable.
    // z-[44]: above the bottom bars (z-40), below the phone menu (z-45), filter drawers (z-60) and dialogs,
    // so a panel the visitor opens is never half hidden behind it.
    <div
      role="region"
      aria-label="Analytics consent"
      className="pointer-events-none fixed inset-x-0 bottom-[var(--hf-dock,0px)] z-[44] px-3 pb-3 sm:px-4 sm:pb-4 lg:bottom-0"
    >
      {/* Compact on phones: it was taller than half the screen there, covering the page, the menu and the filters. */}
      <div className="pointer-events-auto mx-auto flex max-w-3xl flex-col gap-3 rounded-md border-2 border-ink/15 bg-card p-4 text-ink shadow-lift sm:flex-row sm:items-center sm:gap-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <p className="eyebrow mb-2 hidden sm:inline-flex">Your choice</p>
          <p className="font-display text-base font-bold uppercase leading-tight tracking-[0.02em] sm:text-[19px]">
            Help us improve the station?
          </p>
          <p className="mt-1 text-[13px] leading-5 text-muted sm:mt-1.5 sm:text-sm sm:leading-6">
            We use Google Analytics and PostHog to see which pages and hackathons are useful, and PostHog records replayable sessions with every form field
            masked. They set cookies and share your visit with these providers. Change this anytime in the footer.{' '}
            <Link href="/privacy" className="font-medium text-ink underline decoration-board decoration-2 underline-offset-2 hover:text-accent">
              Privacy policy
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 sm:w-[190px] sm:flex-col sm:flex-nowrap">
          <button type="button" className="btn btn-primary flex-[3] px-3 sm:w-full sm:flex-none" onClick={() => choose('granted')}>
            Accept analytics
          </button>
          <button type="button" className="btn btn-secondary flex-[2] px-3 sm:w-full sm:flex-none" onClick={() => choose('denied')}>
            Decline
          </button>
          {choice && (
            <button type="button" className="btn btn-ghost basis-full sm:w-full" onClick={() => setOpen(false)}>
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

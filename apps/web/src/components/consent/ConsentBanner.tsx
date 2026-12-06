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
    <div
      role="region"
      aria-label="Analytics consent"
      className="pointer-events-none fixed inset-x-0 bottom-[var(--hf-dock,0px)] z-[70] px-3 pb-3 sm:px-4 sm:pb-4 lg:bottom-0"
    >
      <div className="pointer-events-auto mx-auto flex max-w-3xl flex-col gap-4 rounded-md border-2 border-ink/15 bg-card p-4 text-ink shadow-lift sm:flex-row sm:items-center sm:p-5">
        <div className="min-w-0 flex-1">
          <p className="eyebrow mb-2">Your choice</p>
          <p className="font-display text-[19px] font-bold uppercase leading-tight tracking-[0.02em]">
            Help us improve the station?
          </p>
          <p className="mt-1.5 text-sm leading-6 text-muted">
            We use Google Analytics and PostHog to see which pages and hackathons are useful. With PostHog we also record replayable sessions; all form fields are masked. They set cookies and share your visit with us and our analytics providers. You can
            change this anytime in the footer.{' '}
            <Link href="/privacy" className="font-medium text-ink underline decoration-board decoration-2 underline-offset-2 hover:text-accent">
              Privacy policy
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:w-[190px]">
          <button type="button" className="btn btn-primary w-full" onClick={() => choose('granted')}>
            Accept analytics
          </button>
          <button type="button" className="btn btn-secondary w-full" onClick={() => choose('denied')}>
            Decline
          </button>
          {choice && (
            <button type="button" className="btn btn-ghost w-full" onClick={() => setOpen(false)}>
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

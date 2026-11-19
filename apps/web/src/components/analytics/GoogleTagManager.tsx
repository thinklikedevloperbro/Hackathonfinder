'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { GTM_ID, isAdminPath, pageView } from '@/lib/analytics';

/**
 * Google Tag Manager for GTM-KQSD8NWJ, mounted in app/layout.tsx.
 *
 * The loader is a plain inline script in the document head (Google's own placement), not
 * next/script, so it starts before React hydrates and survives the first paint. It is skipped
 * on /admin and when the browser sends Do Not Track or Global Privacy Control, matching the
 * first-party Tracker and Vercel Speed Insights.
 *
 * Consent: the container is only injected after the visitor accepts analytics in the banner
 * (localStorage "hf_consent" = "granted"). Consent Mode defaults are pushed first regardless,
 * so if an old choice exists GTM is told about it before any tag can run. Keep CONSENT_KEY in
 * lib/consent.ts in sync with the literal below.
 */
const LOADER = `(function (w, d) {
  try {
    var n = w.navigator || {};
    if (n.globalPrivacyControl === true || n.doNotTrack === '1' || n.doNotTrack === 'yes' || w.doNotTrack === '1' || n.msDoNotTrack === '1') return;
    var p = w.location.pathname;
    if (p === '/admin' || p.indexOf('/admin/') === 0) return;
    w.dataLayer = w.dataLayer || [];
    w.gtag = w.gtag || function () { w.dataLayer.push(arguments); };
    w.gtag('consent', 'default', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied'
    });
    w.__hfLoadGtm = function () {
      if (w.__hfGtm) return false;
      w.__hfGtm = true;
      w.gtag('js', new Date());
      w.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      var f = d.getElementsByTagName('script')[0];
      var j = d.createElement('script');
      j.async = true;
      j.src = 'https://www.googletagmanager.com/gtm.js?id=${GTM_ID}';
      f.parentNode.insertBefore(j, f);
      return true;
    };
    var choice = null;
    try { choice = w.localStorage.getItem('hf_consent'); } catch (e) {}
    if (choice === 'granted') {
      w.gtag('consent', 'update', { analytics_storage: 'granted' });
      w.__hfLoadGtm();
    }
  } catch (e) {}
})(window, document);`;

/** The head snippet: put this first inside <head>, once per document. */
export function GoogleTagManager() {
  return <script id="google-tag-manager" dangerouslySetInnerHTML={{ __html: LOADER }} />;
}

/** The <noscript> fallback: put this first inside <body>. */
export function GoogleTagManagerNoScript() {
  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
        height="0"
        width="0"
        style={{ display: 'none', visibility: 'hidden' }}
        title="Google Tag Manager"
      />
    </noscript>
  );
}

/**
 * A page_view event for every route change (and the first load). The App Router uses
 * history.pushState, so the container never sees a new document on its own.
 */
export default function GtmPageViews() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || isAdminPath(pathname)) return;
    // Let Next.js commit the new <title> before we read document.title. The ref is set inside the
    // timer so React's development double-effect still produces exactly one page_view.
    const timer = window.setTimeout(() => {
      if (last.current === pathname) return;
      last.current = pathname;
      pageView(pathname);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  return null;
}

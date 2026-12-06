'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

const PENDING = '[data-reveal]:not(.is-visible), [data-reveal-stagger]:not(.is-visible)';

/**
 * Site-wide scroll motion, driven by data attributes so pages stay server-rendered:
 * - data-reveal="up|left|right|zoom|fade" fades an element in when it scrolls into view.
 * - data-reveal-stagger on a container reveals its children one after another.
 * Also renders the scroll progress bar at the top of the page.
 */
export default function ScrollEffects() {
  const pathname = usePathname();
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.querySelectorAll<HTMLElement>(PENDING).forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.1 }
    );
    const observeWithin = (root: ParentNode) => root.querySelectorAll<HTMLElement>(PENDING).forEach((el) => io.observe(el));
    observeWithin(document);

    // Content rendered later (client-side lists) is checked as it arrives. Only the added nodes are
    // searched: the homepage's departures board changes the page many times a second, and searching
    // the whole document each time kept the main thread busy and made scrolling stutter.
    const mo = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches(PENDING)) io.observe(node);
          observeWithin(node);
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);

  // The progress bar runs on CSS scroll-driven animations where supported (globals.css). Elsewhere it
  // is moved here, once per frame, on the bar itself: a custom property on <html> would make the
  // browser restyle the whole page on every frame of scrolling.
  useEffect(() => {
    const el = bar.current;
    if (!el || CSS.supports('animation-timeline: scroll()')) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const root = document.documentElement;
      const max = root.scrollHeight - root.clientHeight;
      el.style.transform = `scaleX(${max > 0 ? Math.min(1, root.scrollTop / max) : 0})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [pathname]);

  return <div ref={bar} aria-hidden="true" className="scroll-progress pointer-events-none fixed inset-x-0 top-0 z-[70] h-[2px] bg-accent" />;
}

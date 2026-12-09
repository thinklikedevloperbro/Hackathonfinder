'use client';

import { useEffect, useState } from 'react';

export interface MotionState {
  /** True when animations should actively advance. */
  active: boolean;
  /** True when OS prefers-reduced-motion is set. */
  reduced: boolean;
  /** True when MotionToggle has paused animations. */
  paused: boolean;
  /** True when the browser tab is hidden. */
  hidden: boolean;
}

/**
 * Coordinates seasonal animations with OS prefers-reduced-motion, the site's
 * MotionToggle (`data-motion="paused"` on <html>), and tab visibility.
 */
export function useMotionState(): MotionState {
  const [state, setState] = useState<MotionState>({
    active: false,
    reduced: false,
    paused: false,
    hidden: false,
  });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const compute = (): MotionState => {
      const reduced = mq.matches;
      const paused = document.documentElement.dataset.motion === 'paused';
      const hidden = document.visibilityState === 'hidden';
      return { active: !reduced && !paused && !hidden, reduced, paused, hidden };
    };

    const sync = () => setState(compute());
    sync();

    mq.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);

    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-motion'],
    });

    return () => {
      mq.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      observer.disconnect();
    };
  }, []);

  return state;
}

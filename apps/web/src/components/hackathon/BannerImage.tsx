'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import NameBanner from './NameBanner';

interface BannerImageProps {
  src: string;
  /** The event's name: its name banner shows while the picture loads, and stays if it fails. */
  title: string;
  /** Load straight away (the first cards on a page) instead of when scrolled near. */
  eager?: boolean;
}

/**
 * A banner from another site, shown whole over a blurred copy of itself so a poster or an
 * odd-sized banner never leaves bare bars. Until it has loaded (some organizers serve 10 MB
 * pictures from slow servers) the event's name banner holds the space, and it stays if the
 * link breaks: never an empty or half-drawn box. Plain imgs, since banners come from many hosts.
 */
export default function BannerImage({ src, title, eager = false }: BannerImageProps) {
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading');
  const ref = useRef<HTMLImageElement>(null);

  // A cached picture can finish before React attaches onLoad; read its state once mounted.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete) setState(img.naturalWidth > 0 ? 'loaded' : 'failed');
  }, [src]);

  if (state === 'failed') return <NameBanner title={title} />;
  const ready = state === 'loaded';
  const common = {
    src,
    loading: eager ? ('eager' as const) : ('lazy' as const),
    decoding: 'async' as const,
    referrerPolicy: 'no-referrer' as const,
    onError: () => setState('failed'),
  };
  return (
    <>
      {!ready && <NameBanner title={title} />}
      <div aria-hidden="true" className={cn('absolute inset-0 scale-110 blur-xl transition-opacity duration-300', ready ? 'opacity-60' : 'opacity-0')}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img {...common} alt="" className="h-full w-full object-cover" />
      </div>
      <div className={cn('absolute inset-0 transition-opacity duration-300', ready ? 'opacity-100' : 'opacity-0')}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img {...common} ref={ref} alt={`${title} banner`} onLoad={() => setState('loaded')} className="h-full w-full object-contain" />
      </div>
    </>
  );
}

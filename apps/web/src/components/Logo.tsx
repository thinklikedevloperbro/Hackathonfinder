import Link from 'next/link';
import { BrandMark } from '@/components/BrandMark';
import { cn } from '@/lib/cn';

/**
 * The wordmark, "HACKATHONFINDER" on a station signboard (a yellow plate with a black inset
 * rule). `mark` adds the ticket icon beside it (the footer uses it; the navbar doesn't).
 * `dark` is kept for older callers; the plate reads on any background.
 */
export function Logo({ size = 'md', mark = false }: { dark?: boolean; size?: 'md' | 'lg'; mark?: boolean }) {
  return (
    <Link
      href="/"
      className={cn('flex shrink-0 items-center rounded-md', size === 'md' ? 'gap-2' : 'gap-3')}
      aria-label="HackathonFinder home"
      translate="no"
    >
      {mark && <BrandMark className={cn('shrink-0', size === 'md' ? 'h-10 w-10' : 'h-14 w-14')} />}
      <span className={cn('station-board flex flex-col items-center', size === 'md' ? 'px-3 py-[7px]' : 'px-5 py-3')}>
        <span
          className={cn(
            'font-display font-extrabold uppercase leading-none tracking-[0.05em]',
            size === 'md' ? 'text-[19px]' : 'text-[28px]'
          )}
        >
          Hackathon<span className="text-accent">Finder</span>
        </span>
      </span>
    </Link>
  );
}

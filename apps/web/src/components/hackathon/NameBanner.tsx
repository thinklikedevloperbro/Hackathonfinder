import { cn } from '@/lib/cn';

/** Longer names get a smaller size, so any name fits in three lines on a card or the hero. */
function nameSize(title: string): string {
  const n = title.trim().length;
  if (n <= 18) return 'text-[clamp(18px,9.5cqw,64px)]';
  if (n <= 34) return 'text-[clamp(16px,7.4cqw,54px)]';
  if (n <= 60) return 'text-[clamp(14px,5.8cqw,44px)]';
  return 'text-[clamp(13px,4.6cqw,36px)]';
}

/**
 * The banner for an event without one of its own (or whose banner link broke): its name on a
 * station signboard over the dark canopy, with the yellow platform edge along the bottom.
 * Only the name, never a stock photo of some other event. Fills its positioned parent.
 */
export default function NameBanner({ title, className }: { title: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={`${title} banner`}
      className={cn('absolute inset-0 flex items-center justify-center bg-[#16130f] px-[7%] pb-[6%] pt-[5%] [container-type:inline-size]', className)}
    >
      <span className="station-board flex max-h-full max-w-full items-center justify-center px-[5cqw] py-[3.4cqw] text-center">
        <span translate="no" className={cn('line-clamp-3 break-words font-display font-extrabold uppercase leading-[1.04] tracking-[0.03em]', nameSize(title))}>
          {title}
        </span>
      </span>
      <span aria-hidden="true" className="platform-edge absolute inset-x-0 bottom-0" />
    </div>
  );
}

import { BRAND_BLACK, BRAND_MARK_PATH, BRAND_YELLOW } from '@/lib/brand';

/**
 * The ticket mark, drawn inline so it stays sharp at any size and costs no request.
 * Decorative by default (the logo link carries the name); pass `title` when it stands alone.
 */
export function BrandMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 640 640"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
    >
      <rect width="640" height="640" rx="64" fill={BRAND_BLACK} />
      <path fill={BRAND_YELLOW} fillRule="evenodd" d={BRAND_MARK_PATH} />
    </svg>
  );
}

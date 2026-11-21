import { cn } from '@/lib/cn';

/**
 * The platforms we read, by source slug: each one's own app icon (from its site), in
 * public/logos. Web search results are listed under "google". Sources without a logo here
 * (college pages, Konfhub, Townscript…) show their name only.
 */
const LOGOS: Record<string, string> = {
  unstop: '/logos/unstop.png',
  devfolio: '/logos/devfolio.png',
  devpost: '/logos/devpost.svg',
  hack2skill: '/logos/hack2skill.png',
  luma: '/logos/luma.png',
  gdg: '/logos/gdg.png',
  mlh: '/logos/mlh.png',
  hackerearth: '/logos/hackerearth.png',
  hackclub: '/logos/hackclub.png',
  knowafest: '/logos/knowafest.png',
  google: '/logos/google.png',
  web: '/logos/google.png',
  instagram: '/logos/instagram.png',
  linkedin: '/logos/linkedin.png',
  facebook: '/logos/facebook.png',
};

/** The source slugs that have a logo, in the order the home page shows them when counts tie. */
export const LOGO_SOURCES = ['unstop', 'devfolio', 'devpost', 'luma', 'gdg', 'hack2skill', 'mlh', 'hackerearth', 'hackclub', 'knowafest', 'google', 'instagram', 'linkedin', 'facebook'];

export const hasSourceLogo = (slug: string | undefined): boolean => Boolean(slug && LOGOS[slug]);

/** A platform's logo at `size` px (decorative: the platform's name is always written next to it). */
export default function SourceLogo({ slug, size = 16, className }: { slug: string | undefined; size?: number; className?: string }) {
  const src = slug ? LOGOS[slug] : undefined;
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" aria-hidden="true" width={size} height={size} loading="lazy" decoding="async" className={cn('shrink-0 rounded-[3px] object-contain', className)} />
  );
}

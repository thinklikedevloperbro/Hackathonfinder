import { cn } from '@/lib/cn';
import BannerImage from './BannerImage';
import NameBanner from './NameBanner';

interface EventArtProps {
  /** Kept for callers that pass it; the cover no longer depends on the theme. */
  theme?: string;
  title: string;
  label?: string;
  className?: string;
  size?: 'card' | 'hero';
  /** The event's own banner or poster. Without one, a banner with the event's name is shown. */
  imageUrl?: string;
  /** Load straight away (above the fold). */
  eager?: boolean;
}

const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?:[a-z]_[^/]*\/)?(v\d+\/.+)$/;

/**
 * Banners we store on Cloudinary are asked for at the size the box needs (a card is
 * ~400px wide), so cards load fast. Other links are used as they are.
 */
export function sizedImage(url: string, width: number): string {
  const m = url.match(CLOUDINARY_UPLOAD);
  return m ? `${m[1]}f_auto,q_auto,c_limit,w_${width}/${m[2]}` : url;
}

/**
 * Cover image for an event or story: the organizer's own banner, shown whole (posters and wide
 * banners both fit). Without one, or when its link breaks, a banner with the event's name. Never
 * a stock photo, which would pass off another event's picture as this one's.
 */
export default function EventArt({ title, label, className, size = 'card', imageUrl: rawImage, eager = false }: EventArtProps) {
  const imageUrl = rawImage ? sizedImage(rawImage, size === 'hero' ? 1400 : 640) : undefined;

  return (
    // Neutral grey while the banner downloads, so a loading card never looks like an empty black box.
    <div className={cn('relative overflow-hidden bg-[#e6dfd1] dark:bg-[#26231d]', className)}>
      {imageUrl ? <BannerImage key={imageUrl} src={imageUrl} title={title} eager={eager} /> : <NameBanner title={title} />}
      {label && (
        <span
          className={cn(
            'absolute left-3 top-3 z-10 rounded-md bg-black/70 px-2 py-1 font-semibold uppercase tracking-wider text-white',
            size === 'hero' ? 'text-xs' : 'text-[10px]'
          )}
        >
          {label}
        </span>
      )}
    </div>
  );
}

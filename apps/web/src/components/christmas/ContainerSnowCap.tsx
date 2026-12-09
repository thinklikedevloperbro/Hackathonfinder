'use client';

interface ContainerSnowCapProps {
  /** Unique suffix so SVG gradient IDs never collide when multiple caps mount on the same page. */
  id: string;
  /** Peak snowbank height in pixels above the container's upper edge. */
  thickness?: 'md' | 'lg';
  /** Include small translucent icicles along the outer corners. */
  icicles?: boolean;
}

/**
 * Thick, 3D-shaded sculpted snowbank resting along the top border of a card/container,
 * wrapping around the upper corners with soft cool-blue shadows and subtle snow drips.
 * Completely non-interactive (`pointer-events-none`) so underlying inputs/links stay unobstructed.
 */
export default function ContainerSnowCap({
  id,
  thickness = 'lg',
  icicles = false,
}: ContainerSnowCapProps) {
  const isLg = thickness === 'lg';
  const svgH = isLg ? 36 : 28;
  const topOffset = isLg ? '-top-[16px]' : '-top-[12px]';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 ${topOffset} z-20 select-none overflow-visible`}
    >
      <svg
        viewBox={`0 0 1000 ${svgH}`}
        preserveAspectRatio="none"
        className="block w-full overflow-visible"
        style={{ height: svgH }}
      >
        <defs>
          <linearGradient id={`hf-cap-snow-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
            <stop offset="52%" stopColor="#eef5fd" stopOpacity="0.96" />
            <stop offset="84%" stopColor="#c9def2" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#9ab6d4" stopOpacity="0.82" />
          </linearGradient>
          <linearGradient id={`hf-cap-shadow-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#08090d" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#08090d" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Soft cast shadow onto container top rim */}
        <path
          d={
            isLg
              ? 'M 6 20 Q 500 26 994 20 L 994 31 Q 500 34 6 31 Z'
              : 'M 6 15 Q 500 20 994 15 L 994 24 Q 500 26 6 24 Z'
          }
          fill={`url(#hf-cap-shadow-${id})`}
        />

        {/* Thick sculpted snowbank wrapping both upper corners with organic overhangs */}
        <path
          d={
            isLg
              ? 'M -2 24 C -4 14, 10 6, 36 8 C 72 11, 108 2, 162 5 C 218 8, 260 1, 326 4 C 388 7, 442 0, 506 4 C 572 8, 634 1, 698 5 C 760 8, 816 2, 876 6 C 928 9, 964 4, 994 10 C 1004 12, 1004 20, 1002 25 C 986 24, 974 28, 962 22 C 942 19, 916 26, 898 20 C 868 18, 848 27, 830 20 C 794 18, 764 25, 742 19 C 700 18, 668 26, 646 19 C 602 18, 574 27, 554 19 C 512 18, 482 26, 462 19 C 420 18, 392 26, 372 19 C 330 18, 296 25, 276 19 C 234 18, 206 27, 186 20 C 146 18, 120 26, 100 19 C 62 18, 36 27, 18 21 C 8 19, 2 24, -2 24 Z'
              : 'M -2 19 C -4 11, 10 5, 36 6 C 78 9, 122 2, 180 4 C 242 7, 294 1, 360 4 C 424 7, 480 1, 548 4 C 618 7, 678 1, 748 5 C 814 8, 874 2, 932 6 C 966 8, 990 5, 1002 12 C 1004 15, 1003 18, 1001 20 C 986 19, 972 22, 956 17 C 924 15, 898 21, 876 16 C 836 15, 804 21, 782 16 C 736 15, 704 21, 682 16 C 632 15, 598 22, 574 16 C 524 15, 492 21, 468 16 C 416 15, 384 21, 360 16 C 308 15, 274 22, 250 16 C 202 15, 168 21, 146 16 C 102 15, 72 21, 52 16 C 26 15, 10 20, -2 19 Z'
          }
          fill={`url(#hf-cap-snow-${id})`}
        />

        {/* Crisp moonlit highlight crest along top edge */}
        <path
          d={
            isLg
              ? 'M 4 14 C 24 6, 62 10, 106 5 C 162 2, 214 8, 278 3 C 342 1, 408 7, 476 3 C 546 1, 616 7, 686 4 C 756 2, 826 7, 896 5 C 942 4, 974 7, 996 13'
              : 'M 4 11 C 28 5, 72 8, 128 4 C 194 2, 254 7, 326 3 C 398 1, 464 6, 536 3 C 608 1, 678 6, 750 4 C 822 2, 892 6, 958 5 C 978 5, 992 8, 998 12'
          }
          stroke="rgba(255, 255, 255, 0.92)"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />

        {/* Optional corner icicles */}
        {icicles && (
          <g fill="#d6e8fb" fillOpacity="0.82">
            <path d="M 18 21 L 21 33 L 24 21 Z" />
            <path d="M 32 20 L 34 28 L 36 20 Z" />
            <path d="M 964 21 L 966.5 31 L 969 21 Z" />
            <path d="M 978 22 L 981 34 L 984 22 Z" />
          </g>
        )}
      </svg>
    </div>
  );
}

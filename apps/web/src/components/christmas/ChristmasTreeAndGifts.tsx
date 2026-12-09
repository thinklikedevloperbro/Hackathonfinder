'use client';

const TREE_FAIRY_LIGHTS = [
  { x: 96, y: 54, delay: '0.1s', dur: '2.5s' },
  { x: 112, y: 66, delay: '0.9s', dur: '3.0s' },
  { x: 82, y: 84, delay: '0.4s', dur: '2.7s' },
  { x: 103, y: 92, delay: '1.3s', dur: '2.4s' },
  { x: 122, y: 96, delay: '0.7s', dur: '3.2s' },
  { x: 74, y: 116, delay: '1.5s', dur: '2.6s' },
  { x: 95, y: 124, delay: '0.2s', dur: '2.9s' },
  { x: 118, y: 120, delay: '1.1s', dur: '2.5s' },
  { x: 136, y: 128, delay: '0.6s', dur: '3.1s' },
  { x: 64, y: 148, delay: '1.4s', dur: '2.8s' },
  { x: 88, y: 156, delay: '0.3s', dur: '2.4s' },
  { x: 112, y: 152, delay: '1.0s', dur: '3.3s' },
  { x: 138, y: 158, delay: '0.8s', dur: '2.7s' },
];

const ORNAMENTS = [
  { cx: 104, cy: 56, r: 3.4, color: '#d62c22' },
  { cx: 90, cy: 76, r: 3.8, color: '#ffc629' },
  { cx: 115, cy: 84, r: 3.5, color: '#d62c22' },
  { cx: 80, cy: 105, r: 4.1, color: '#d62c22' },
  { cx: 106, cy: 110, r: 3.8, color: '#ffc629' },
  { cx: 127, cy: 114, r: 3.6, color: '#d62c22' },
  { cx: 70, cy: 138, r: 4.2, color: '#ffc629' },
  { cx: 98, cy: 144, r: 4.4, color: '#d62c22' },
  { cx: 126, cy: 142, r: 4.0, color: '#ffc629' },
  { cx: 142, cy: 150, r: 3.5, color: '#d62c22' },
];

/**
 * Decorated evergreen Christmas tree with glowing star, warm twinkling fairy lights,
 * red & gold ornaments, ribbons, snow-dusted branches, and wrapped gifts at its base.
 */
export default function ChristmasTreeAndGifts() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute bottom-[6px] right-0 z-[1] origin-bottom-right scale-[0.54] select-none sm:right-2 sm:scale-[0.76] lg:right-3 lg:scale-[0.94] xl:right-5 xl:scale-100"
    >
      <div className="relative h-[220px] w-[200px]">
        <svg
          width="200"
          height="220"
          viewBox="0 0 200 220"
          className="overflow-visible"
          fill="none"
        >
          <defs>
            <radialGradient id="hf-tree-star-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff8cc" stopOpacity="0.95" />
              <stop offset="35%" stopColor="#ffc629" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#ffc629" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="hf-tree-snow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="65%" stopColor="#e3eefb" />
              <stop offset="100%" stopColor="#b0cae6" />
            </linearGradient>
            <linearGradient id="hf-gift-red" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#d62c22" />
              <stop offset="100%" stopColor="#8d1711" />
            </linearGradient>
            <linearGradient id="hf-gift-cream" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fffaf0" />
              <stop offset="100%" stopColor="#dfd5c3" />
            </linearGradient>
            <linearGradient id="hf-gift-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffd75e" />
              <stop offset="100%" stopColor="#cc9200" />
            </linearGradient>
          </defs>

          {/* Soft grounding shadows under tree & gifts */}
          <ellipse cx="102" cy="198" rx="68" ry="11" fill="rgba(8, 12, 18, 0.45)" />

          {/* Tree trunk */}
          <rect x="94" y="168" width="16" height="28" rx="2" fill="#462d1b" />
          <rect x="97" y="168" width="4" height="28" fill="#5e3e27" opacity="0.6" />

          {/* Evergreen tiers (bottom -> top) with organic serrated bough silhouettes */}
          {/* Tier 4 (bottom) */}
          <path
            d="M 102 104 L 40 170 Q 52 174 64 169 Q 76 177 88 171 Q 102 178 116 171 Q 128 177 140 169 Q 152 174 164 170 Z"
            fill="#103220"
          />
          <path
            d="M 102 108 L 46 168 Q 74 174 102 172 Q 130 174 158 168 Z"
            fill="#16422a"
          />

          {/* Tier 3 */}
          <path
            d="M 102 74 L 50 138 Q 62 142 74 137 Q 88 144 102 139 Q 116 144 130 137 Q 142 142 154 138 Z"
            fill="#143c26"
          />
          <path
            d="M 102 78 L 56 135 Q 80 140 102 138 Q 124 140 148 135 Z"
            fill="#1b4d32"
          />

          {/* Tier 2 */}
          <path
            d="M 102 48 L 62 104 Q 74 108 86 103 Q 102 110 118 103 Q 130 108 142 104 Z"
            fill="#18472d"
          />
          <path
            d="M 102 52 L 68 101 Q 86 106 102 104 Q 118 106 136 101 Z"
            fill="#20593a"
          />

          {/* Tier 1 (top) */}
          <path
            d="M 102 24 L 74 72 Q 88 77 102 74 Q 116 77 130 72 Z"
            fill="#236140"
          />

          {/* Snow accumulated along branch tips and ridges */}
          <path
            d="M 88 47 Q 95 43 102 45 Q 110 43 116 47 Q 102 50 88 47 Z"
            fill="url(#hf-tree-snow)"
          />
          <path
            d="M 73 72 Q 82 65 92 71 Q 84 75 73 72 Z M 112 71 Q 122 65 131 72 Q 120 75 112 71 Z"
            fill="url(#hf-tree-snow)"
          />
          <path
            d="M 60 103 Q 71 94 83 101 Q 72 107 60 103 Z M 94 104 Q 102 99 112 104 Q 102 108 94 104 Z M 120 101 Q 132 94 143 103 Q 131 107 120 101 Z"
            fill="url(#hf-tree-snow)"
          />
          <path
            d="M 48 137 Q 61 127 75 135 Q 61 141 48 137 Z M 90 137 Q 103 131 116 137 Q 103 142 90 137 Z M 129 135 Q 143 127 156 137 Q 143 141 129 135 Z"
            fill="url(#hf-tree-snow)"
          />
          <path
            d="M 40 169 Q 53 160 66 167 Q 53 173 40 169 Z M 138 167 Q 151 160 164 169 Q 151 173 138 167 Z"
            fill="url(#hf-tree-snow)"
          />

          {/* Subtle decorative crimson & gold garland ribbons */}
          <path
            d="M 84 62 Q 102 72 119 65 M 70 95 Q 102 110 134 97 M 58 130 Q 102 148 146 132 M 48 162 Q 102 178 156 161"
            stroke="#c8261d"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.88"
          />
          <path
            d="M 85 63 Q 102 73 118 66 M 71 96 Q 102 111 133 98 M 59 131 Q 102 149 145 133"
            stroke="#ffc629"
            strokeWidth="0.9"
            strokeLinecap="round"
            strokeDasharray="3 4"
            opacity="0.85"
          />

          {/* Red and gold ornaments with specular highlight */}
          {ORNAMENTS.map((o, i) => (
            <g key={i}>
              <circle cx={o.cx} cy={o.cy} r={o.r} fill={o.color} />
              <circle
                cx={o.cx - o.r * 0.32}
                cy={o.cy - o.r * 0.32}
                r={o.r * 0.28}
                fill="#ffffff"
                opacity="0.72"
              />
            </g>
          ))}

          {/* Glowing golden star at top of the tree */}
          <g className="hf-star-glow">
            <circle cx="102" cy="21" r="22" fill="url(#hf-tree-star-glow)" />
            <path
              d="M 102 9 L 105.4 16.5 L 113.6 17.4 L 107.4 23 L 109.2 31 L 102 26.8 L 94.8 31 L 96.6 23 L 90.4 17.4 L 98.6 16.5 Z"
              fill="#ffd859"
              stroke="#fff4c2"
              strokeWidth="0.8"
            />
          </g>

          {/* ================= Wrapped Christmas Gifts around the bottom ================= */}
          {/* 1. Large Red Gift with Golden Ribbon (left-front) */}
          <g transform="translate(36, 174)">
            <ellipse cx="16" cy="24" rx="18" ry="4" fill="rgba(8,12,18,0.45)" />
            <rect x="0" y="3" width="30" height="20" rx="2" fill="url(#hf-gift-red)" />
            <rect x="-1.5" y="0" width="33" height="5" rx="1.2" fill="#d93227" />
            {/* Gold cross ribbon & bow */}
            <rect x="13" y="0" width="4" height="23" fill="#ffc629" />
            <rect x="0" y="10" width="30" height="3.2" fill="#ffc629" />
            <path d="M 15 0 C 10 -6, 5 -3, 12 0 Z M 15 0 C 20 -6, 25 -3, 18 0 Z" fill="#ffd859" />
            {/* Partial snow resting on top edge */}
            <path d="M 0 1 Q 8 -3 15 0 Q 23 -2 30 1 Q 22 3 15 2 Q 7 3 0 1 Z" fill="url(#hf-tree-snow)" />
          </g>

          {/* 2. Cream Gift Box with Red Ribbon (center-left) */}
          <g transform="translate(68, 180)">
            <ellipse cx="13" cy="19" rx="15" ry="3.5" fill="rgba(8,12,18,0.42)" />
            <rect x="0" y="2" width="25" height="16" rx="1.8" fill="url(#hf-gift-cream)" />
            <rect x="-1" y="0" width="27" height="4" rx="1" fill="#fffdf8" />
            <rect x="10.5" y="0" width="4" height="18" fill="#c8261d" />
            <rect x="0" y="8" width="25" height="2.8" fill="#c8261d" />
            <path d="M 12.5 0 C 8 -5, 4 -2, 10 0 Z M 12.5 0 C 17 -5, 21 -2, 15 0 Z" fill="#d62c22" />
            <path d="M 1 1 Q 7 -2 13 0.5 Q 19 -1.5 24 1 Z" fill="url(#hf-tree-snow)" />
          </g>

          {/* 3. Small Golden Present (center-right) */}
          <g transform="translate(106, 182)">
            <ellipse cx="10" cy="17" rx="12" ry="3" fill="rgba(8,12,18,0.42)" />
            <rect x="0" y="2" width="20" height="14" rx="1.6" fill="url(#hf-gift-gold)" />
            <rect x="-1" y="0" width="22" height="3.5" rx="1" fill="#ffe074" />
            <rect x="8.5" y="0" width="3" height="16" fill="#a71e17" />
            <path d="M 10 0 C 6 -4, 3 -1, 8 0 Z M 10 0 C 14 -4, 17 -1, 12 0 Z" fill="#c8261d" />
            <path d="M 1 1 Q 10 -2 19 1 Z" fill="url(#hf-tree-snow)" />
          </g>

          {/* 4. Medium Red Gift with Gold Ribbon (right) */}
          <g transform="translate(132, 172)">
            <ellipse cx="14" cy="26" rx="16" ry="3.8" fill="rgba(8,12,18,0.45)" />
            <rect x="0" y="3" width="27" height="22" rx="2" fill="url(#hf-gift-red)" />
            <rect x="-1.2" y="0" width="29.4" height="4.8" rx="1.1" fill="#df3429" />
            <rect x="11.5" y="0" width="4" height="25" fill="#ffc629" />
            <rect x="0" y="11" width="27" height="3" fill="#ffc629" />
            <path d="M 13.5 0 C 9 -6, 5 -2, 11 0 Z M 13.5 0 C 18 -6, 22 -2, 16 0 Z" fill="#ffd859" />
            <path d="M 0 1 Q 10 -3 20 0 Q 24 -1 27 1.5 Z" fill="url(#hf-tree-snow)" />
          </g>

          {/* 5. Tiny Cream Gift (far right foreground) */}
          <g transform="translate(161, 184)">
            <ellipse cx="8" cy="14" rx="10" ry="2.6" fill="rgba(8,12,18,0.4)" />
            <rect x="0" y="2" width="16" height="11" rx="1.4" fill="url(#hf-gift-cream)" />
            <rect x="6.5" y="0" width="3" height="13" fill="#c8261d" />
            <path d="M 8 0 C 5 -3.5, 2.5 -1, 6.5 0 Z M 8 0 C 11 -3.5, 13.5 -1, 9.5 0 Z" fill="#c8261d" />
          </g>
        </svg>

        {/* Warm twinkling fairy lights on the tree */}
        {TREE_FAIRY_LIGHTS.map((light, idx) => (
          <span
            key={idx}
            className="hf-fairy-dot pointer-events-none absolute"
            style={
              {
                left: `${light.x}px`,
                top: `${light.y}px`,
                width: '5px',
                height: '5px',
                '--fairy-delay': `-${light.delay}`,
                '--fairy-dur': light.dur,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}

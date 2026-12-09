'use client';

/**
 * Illustrated Santa Claus in a gilded crimson sleigh pulled by three leaping reindeer.
 * Facing left so right-to-left flight moves forward naturally, with subtle animated
 * gallop motion on the reindeer and soft warm lantern glow.
 */
function Reindeer({
  x,
  y,
  scale = 1,
  lead = false,
  delay = '0s',
}: {
  x: number;
  y: number;
  scale?: number;
  lead?: boolean;
  delay?: string;
}) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <g className="hf-reindeer-stride" style={{ '--stride-delay': delay } as React.CSSProperties}>
        {/* Back legs */}
        <path
          d="M 32 25 L 43 34 L 46 39"
          stroke="#5c3b24"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 27 25 L 34 36 L 38 40"
          stroke="#482c1a"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Body & neck */}
        <path
          d="M 14 20 C 18 15, 29 15, 36 19 C 39 21, 39 26, 33 27 C 24 28, 17 26, 13 23 Z"
          fill="#6e472b"
        />
        {/* Cream belly highlight */}
        <path d="M 17 24 C 22 26, 29 26, 33 24" stroke="#c8a986" strokeWidth="1.6" strokeLinecap="round" />
        {/* Tail */}
        <path d="M 36 19 L 41 16" stroke="#8b5d3b" strokeWidth="2.4" strokeLinecap="round" />
        {/* Front leaping legs */}
        <path
          d="M 15 22 L 5 27 L 2 31"
          stroke="#6e472b"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 18 24 L 10 31 L 7 35"
          stroke="#4f311d"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Neck & head facing left */}
        <path
          d="M 16 19 L 10 10 L 3 11 C 1 12, 1 15, 4 16 L 11 16 L 15 23 Z"
          fill="#7a5032"
        />
        {/* Antlers */}
        <path
          d="M 10 10 L 14 2 M 12 6 L 17 4 M 11 10 L 9 3 M 10 6 L 6 4"
          stroke="#d4b895"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* Festive collar with tiny gold bell */}
        <path d="M 11 15 L 17 19" stroke="#c8261d" strokeWidth="2.3" strokeLinecap="round" />
        <circle cx="12" cy="18" r="1.7" fill="#ffc629" />
        {/* Nose (warm glowing red on lead reindeer) */}
        {lead ? (
          <>
            <circle cx="2" cy="13" r="5" fill="rgba(255, 72, 58, 0.45)" />
            <circle cx="2" cy="13" r="2.1" fill="#ff4438" />
          </>
        ) : (
          <circle cx="2" cy="13" r="1.4" fill="#2c1a10" />
        )}
      </g>
    </g>
  );
}

export default function SantaSleigh({
  sleighRef,
}: {
  sleighRef?: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={sleighRef}
      aria-hidden="true"
      className="hf-santa-flight pointer-events-none absolute left-0 top-3 z-[2] select-none sm:top-4"
    >
      <div className="hf-santa-float origin-center scale-[0.55] sm:scale-[0.76] lg:scale-100">
        <svg
          width="320"
          height="78"
          viewBox="0 0 320 78"
          className="overflow-visible"
          fill="none"
        >
          <defs>
            <linearGradient id="hf-sleigh-body" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#d62c22" />
              <stop offset="65%" stopColor="#a31a13" />
              <stop offset="100%" stopColor="#72100b" />
            </linearGradient>
            <linearGradient id="hf-sleigh-gold" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffe37a" />
              <stop offset="50%" stopColor="#ffc629" />
              <stop offset="100%" stopColor="#cc9200" />
            </linearGradient>
            <radialGradient id="hf-sleigh-lantern" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff9d6" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#ffc629" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#ffc629" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Golden harness reins linking the sleigh to the three reindeer */}
          <path
            d="M 196 38 Q 146 43 108 32 Q 74 36 22 25"
            stroke="rgba(255, 206, 84, 0.72)"
            strokeWidth="1.2"
            strokeDasharray="1 0"
          />
          <path
            d="M 198 44 Q 150 48 112 37 Q 76 41 26 29"
            stroke="rgba(255, 206, 84, 0.48)"
            strokeWidth="1"
          />

          {/* Three leaping reindeer (lead -> mid -> rear) */}
          <Reindeer x={6} y={10} scale={0.96} lead delay="0s" />
          <Reindeer x={60} y={16} scale={0.92} delay="-0.32s" />
          <Reindeer x={112} y={13} scale={0.95} delay="-0.16s" />

          {/* Gift sack nestled in the back of the sleigh */}
          <path
            d="M 244 26 C 242 15, 256 12, 266 18 C 274 23, 274 38, 264 42 L 244 42 Z"
            fill="#8b5a2b"
          />
          <path d="M 250 18 L 258 14 L 263 18" stroke="#c8261d" strokeWidth="1.6" strokeLinecap="round" />
          {/* Tiny wrapped present peeking out */}
          <rect x="250" y="13" width="9" height="8" rx="1" fill="#ffc629" transform="rotate(-10 254 17)" />
          <path d="M 254 13 L 254 21" stroke="#c8261d" strokeWidth="1.4" transform="rotate(-10 254 17)" />

          {/* Santa Claus */}
          <g>
            {/* Red coat torso */}
            <path
              d="M 218 42 C 218 26, 232 22, 244 27 C 248 31, 249 41, 245 45 Z"
              fill="#c8261d"
            />
            {/* White fur trim */}
            <path d="M 218 39 Q 232 42 246 39" stroke="#f8fafc" strokeWidth="2.4" strokeLinecap="round" />
            {/* Head & beard */}
            <circle cx="229" cy="21" r="5.2" fill="#fbd1b7" />
            <path
              d="M 224 22 C 223 28, 228 31, 233 27 C 235 25, 234 22, 232 21 Z"
              fill="#ffffff"
            />
            {/* Santa hat */}
            <path d="M 224 18 C 226 10, 235 10, 241 15 L 234 19 Z" fill="#c8261d" />
            <path d="M 223 18 Q 229 17 235 19" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="242" cy="15.5" r="2.1" fill="#ffffff" />
            {/* Arm holding reins */}
            <path d="M 226 30 L 210 35" stroke="#c8261d" strokeWidth="3.6" strokeLinecap="round" />
            <circle cx="209" cy="35.5" r="2" fill="#f8fafc" />
          </g>

          {/* Ornate Sleigh Body */}
          <path
            d="M 192 36 C 194 48, 206 54, 224 54 L 266 54 C 276 54, 282 44, 280 30 C 278 24, 271 26, 270 33 C 266 40, 254 40, 240 40 C 222 40, 214 34, 204 32 C 197 30, 191 32, 192 36 Z"
            fill="url(#hf-sleigh-body)"
            stroke="url(#hf-sleigh-gold)"
            strokeWidth="1.6"
          />
          {/* Gold decorative scroll trim on sleigh side */}
          <path
            d="M 206 45 C 222 49, 250 49, 270 43"
            stroke="url(#hf-sleigh-gold)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Curved golden sleigh runners */}
          <path
            d="M 184 55 C 180 62, 190 65, 202 64 L 274 64 C 282 64, 286 58, 282 54"
            stroke="url(#hf-sleigh-gold)"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <line x1="216" y1="54" x2="212" y2="64" stroke="url(#hf-sleigh-gold)" strokeWidth="2" />
          <line x1="258" y1="54" x2="255" y2="64" stroke="url(#hf-sleigh-gold)" strokeWidth="2" />

          {/* Warm glowing bow lantern on front of sleigh */}
          <circle cx="195" cy="35" r="11" fill="url(#hf-sleigh-lantern)" />
          <circle cx="195" cy="35" r="2.2" fill="#fff7d1" />
        </svg>
      </div>
    </div>
  );
}

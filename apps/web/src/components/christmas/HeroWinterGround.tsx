'use client';

import { useEffect, useRef } from 'react';
import { useMotionState } from './useMotionState';
import { useHeroSnow } from './HeroSnowContext';

interface GroundFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

interface DriftGrain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

/**
 * Ornate vintage snow-capped street lamp, snow-covered rock, and fairy-lit pine cluster
 * matching the left & right winter ground reference scenes.
 */
function GroundCornerScene({ side }: { side: 'left' | 'right' }) {
  const isRight = side === 'right';
  return (
    <svg
      width="240"
      height="146"
      viewBox="0 0 240 146"
      className={`pointer-events-none absolute bottom-0 ${
        isRight ? 'right-0 origin-bottom-right' : 'left-0 origin-bottom-left'
      } z-[3] scale-[0.52] sm:scale-[0.72] lg:scale-[0.88] xl:scale-100`}
      fill="none"
    >
      <defs>
        <radialGradient id={`hf-lamp-halo-${side}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff7d1" stopOpacity="0.92" />
          <stop offset="28%" stopColor="#ffc947" stopOpacity="0.55" />
          <stop offset="65%" stopColor="#ff9b1f" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#ff9b1f" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`hf-lamp-snowpool-${side}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffcf54" stopOpacity="0.58" />
          <stop offset="52%" stopColor="#ffa938" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#ffa938" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`hf-rock-${side}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#45413d" />
          <stop offset="100%" stopColor="#201e1b" />
        </linearGradient>
        <linearGradient id={`hf-cap-${side}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="65%" stopColor="#e2edf9" />
          <stop offset="100%" stopColor="#a7c1dc" />
        </linearGradient>
      </defs>

      <g transform={isRight ? 'translate(240, -10) scale(-1, 1)' : 'translate(0, -10)'}>
        {/* Warm golden light pool reflected across surrounding snowdrifts */}
        <ellipse cx="122" cy="116" rx="84" ry="22" fill={`url(#hf-lamp-snowpool-${side})`} />

        {/* Snow-covered evergreen pine trees at the extreme outer corner */}
        <g>
          {/* Back pine */}
          <path d="M 14 112 L 28 52 L 42 112 Z" fill="#102b1d" />
          <path d="M 6 98 L 28 66 L 50 98 Z" fill="#153726" />
          <path d="M 2 114 L 28 82 L 56 114 Z" fill="#1b4530" />
          {/* Snow layers on back pine */}
          <path d="M 20 69 Q 28 63 36 69 Q 28 73 20 69 Z" fill="#edf4fc" />
          <path d="M 11 86 Q 28 78 44 86 Q 28 90 11 86 Z" fill="#e4effb" />

          {/* Front pine slightly inward */}
          <path d="M 38 114 L 54 64 L 72 114 Z" fill="#173e2a" />
          <path d="M 28 115 L 54 78 L 84 115 Z" fill="#1f5037" />
          <path d="M 44 76 Q 54 71 64 76 Q 54 80 44 76 Z" fill="#f3f8ff" />
          <path d="M 34 95 Q 54 87 74 95 Q 54 99 34 95 Z" fill="#e8f2fd" />

          {/* Subtle warm fairy glints inside pine boughs */}
          <circle cx="24" cy="84" r="2" fill="#ffe17d" opacity="0.88" />
          <circle cx="38" cy="94" r="2.2" fill="#ffd24c" opacity="0.9" />
          <circle cx="56" cy="86" r="1.9" fill="#ffe17d" opacity="0.85" />
          <circle cx="64" cy="100" r="2.1" fill="#ffd24c" opacity="0.85" />
        </g>

        {/* Snow-capped granite rock resting in foreground snow */}
        <g>
          <path
            d="M 30 115 C 32 100, 44 90, 58 90 C 70 90, 82 98, 86 114 Z"
            fill={`url(#hf-rock-${side})`}
          />
          <path
            d="M 35 103 C 39 92, 49 87, 61 88 C 72 89, 79 95, 83 104 C 77 107, 71 101, 64 104 C 55 106, 48 99, 41 104 Z"
            fill={`url(#hf-cap-${side})`}
          />
        </g>

        {/* Ornate vintage cast-iron street lamp post */}
        <g>
          {/* Ambient golden bloom around lantern */}
          <circle cx="122" cy="48" r="46" fill={`url(#hf-lamp-halo-${side})`} />

          {/* Stepped cast-iron pedestal base */}
          <path d="M 111 118 L 133 118 L 130 112 L 114 112 Z" fill="#181613" />
          <path d="M 115 112 L 129 112 L 126 102 L 118 102 Z" fill="#27241f" />
          {/* Slender fluted column */}
          <rect x="119" y="64" width="6" height="39" fill="#1b1815" />
          <rect x="120.5" y="64" width="1.6" height="39" fill="#3a352e" opacity="0.7" />
          {/* Decorative collar */}
          <rect x="116" y="62" width="12" height="3.5" rx="1.5" fill="#2c2822" />
          <path d="M 113 62 L 131 62 L 128 58 L 116 58 Z" fill="#1f1c18" />

          {/* Lantern glass housing */}
          <path d="M 111 40 L 133 40 L 129 58 L 115 58 Z" fill="rgba(255, 224, 130, 0.25)" />
          {/* Glowing warm lantern inner core */}
          <ellipse cx="122" cy="49" rx="7" ry="8.5" fill="#fff7d6" />
          <ellipse cx="122" cy="49" rx="10" ry="11" fill="#ffc629" opacity="0.45" />
          {/* Iron cage ribs */}
          <path
            d="M 111 40 L 115 58 M 133 40 L 129 58 M 122 40 L 122 58 M 111 40 L 133 40"
            stroke="#1e1b17"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Peaked lantern roof & finial */}
          <path d="M 107 40 L 122 27 L 137 40 Z" fill="#1b1814" />
          <circle cx="122" cy="25" r="2.2" fill="#2d2923" />

          {/* Fluffy sculpted snow cap piled on lantern roof */}
          <path
            d="M 106 40 C 105 35, 112 30, 122 28 C 132 30, 139 35, 138 40 C 133 42, 128 38, 122 40 C 116 38, 111 42, 106 40 Z"
            fill={`url(#hf-cap-${side})`}
          />
          <path
            d="M 110 35 Q 122 29 134 35"
            stroke="#ffffff"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  );
}

/**
 * Continuous deep snowy winter ground along the bottom of the hero section,
 * with multi-layer irregular snowdrifts, settling snow from the sky and sign,
 * occasional micro-slides, and left/right ornate snow-capped street lamps & pines.
 */
export default function HeroWinterGround() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const { active, reduced } = useMotionState();
  const { registerGround } = useHeroSnow();

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const H = 136;
    let W = wrap.clientWidth || window.innerWidth;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const cols = 140;
    const frontH = new Float32Array(cols);
    const maxH = new Float32Array(cols);

    const initHeights = () => {
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1);
        // Substantial continuous snow across center (24-34px) rising smoothly under the left/right lamps, rocks & pines (38-46px).
        const edgeBoost = Math.pow(Math.abs(u - 0.5) * 2, 2.0) * 18;
        const undulation =
          Math.sin(u * Math.PI * 5.2) * 4.8 +
          Math.cos(u * Math.PI * 11.4) * 2.4 +
          Math.sin(u * Math.PI * 2.3 + 1.1) * 3.2;
        const base = 24 + edgeBoost + undulation;
        frontH[i] = Math.max(18, base);
        maxH[i] = Math.min(58, frontH[i] + 12 + edgeBoost * 0.25);
      }
    };
    initHeights();

    const resize = () => {
      W = wrap.clientWidth || window.innerWidth;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const flakeCount = W < 640 ? 22 : 42;
    const flakes: GroundFlake[] = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * W,
      y: Math.random() * (H - 36),
      vx: -6 + Math.random() * 12,
      vy: 22 + Math.random() * 22,
      r: 1.2 + Math.random() * 1.7,
      alpha: 0.45 + Math.random() * 0.42,
    }));
    const grains: DriftGrain[] = [];

    // Register landing handler so snow falling from the hanging sign and headline physically lands on the snow ground.
    registerGround((heroX: number, amount: number) => {
      const stepX = W / (cols - 1);
      const col = Math.max(0, Math.min(cols - 1, Math.round(heroX / stepX)));
      if (amount > 0) {
        for (let offset = -4; offset <= 4; offset++) {
          const c = col + offset;
          if (c >= 0 && c < cols) {
            const weight = 1 - Math.abs(offset) * 0.19;
            frontH[c] = Math.min(maxH[c], frontH[c] + amount * weight * 0.65);
          }
        }
        const impactY = H - frontH[col];
        for (let k = 0; k < 4; k++) {
          grains.push({
            x: col * stepX + (Math.random() - 0.5) * 12,
            y: impactY - 1,
            vx: (Math.random() - 0.5) * 32,
            vy: -16 - Math.random() * 16,
            r: 1.0 + Math.random() * 1.3,
            alpha: 0.88,
          });
        }
      }
      const heroTotalH = wrap.parentElement?.clientHeight ?? H;
      return heroTotalH - 7 - frontH[col];
    });

    const drawGround = (time: number) => {
      ctx.clearRect(0, 0, W, H);
      const stepX = W / (cols - 1);

      // Layer 1 (far shadow ridge): deeper cool moonlit slate-blue snow bank.
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1);
        const edge = Math.pow(Math.abs(u - 0.5) * 2, 1.9) * 36;
        const y = H - (34 + edge + Math.sin(u * Math.PI * 4.2 + 0.6) * 7.5 + Math.cos(u * Math.PI * 8.5) * 3);
        ctx.lineTo(i * stepX, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      const backGrad = ctx.createLinearGradient(0, H - 82, 0, H);
      backGrad.addColorStop(0, 'rgba(154, 180, 208, 0.42)');
      backGrad.addColorStop(1, 'rgba(72, 92, 118, 0.56)');
      ctx.fillStyle = backGrad;
      ctx.fill();
      ctx.restore();

      // Layer 2 (mid-ground drift): soft winter snow with rolling contours.
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1);
        const edge = Math.pow(Math.abs(u - 0.5) * 2, 2.0) * 34;
        const y = H - (28 + edge + Math.cos(u * Math.PI * 5.7 + 1.4) * 5.5);
        ctx.lineTo(i * stepX, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      const midGrad = ctx.createLinearGradient(0, H - 68, 0, H);
      midGrad.addColorStop(0, 'rgba(222, 234, 248, 0.78)');
      midGrad.addColorStop(1, 'rgba(148, 174, 202, 0.85)');
      ctx.fillStyle = midGrad;
      ctx.fill();
      ctx.restore();

      // Layer 3 (foreground accumulated snow): smooth curve from heightfield with shadow & crest.
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H - frontH[0]);
      for (let i = 1; i < cols; i++) {
        const xPrev = (i - 1) * stepX;
        const yPrev = H - frontH[i - 1];
        const xCurr = i * stepX;
        const yCurr = H - frontH[i];
        ctx.quadraticCurveTo(xPrev, yPrev, (xPrev + xCurr) / 2, (yPrev + yCurr) / 2);
      }
      ctx.lineTo(W, H - frontH[cols - 1]);
      ctx.lineTo(W, H);
      ctx.closePath();
      const fgGrad = ctx.createLinearGradient(0, H - 68, 0, H);
      fgGrad.addColorStop(0, '#ffffff');
      fgGrad.addColorStop(0.42, '#e8f1fc');
      fgGrad.addColorStop(1, '#b8cfe8');
      ctx.fillStyle = fgGrad;
      ctx.fill();

      // Warm golden light reflections cast onto the snow from the left & right street lamps.
      ctx.save();
      ctx.clip();
      const lampOffset = W < 640 ? 64 : W < 1024 ? 90 : 122;
      const glowRadius = W < 640 ? 52 : 92;
      for (const cx of [lampOffset, W - lampOffset]) {
        const gy = H - 22;
        const g = ctx.createRadialGradient(cx, gy, 4, cx, gy, glowRadius);
        g.addColorStop(0, 'rgba(255, 204, 72, 0.45)');
        g.addColorStop(0.45, 'rgba(255, 170, 50, 0.18)');
        g.addColorStop(1, 'rgba(255, 170, 50, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - glowRadius, H - 72, glowRadius * 2, 72);
      }
      ctx.restore();

      // Crisp moonlit highlight along the top snow ridge.
      ctx.beginPath();
      ctx.moveTo(0, H - frontH[0]);
      for (let i = 1; i < cols; i++) {
        const xPrev = (i - 1) * stepX;
        const yPrev = H - frontH[i - 1];
        const xCurr = i * stepX;
        const yCurr = H - frontH[i];
        ctx.quadraticCurveTo(xPrev, yPrev, (xPrev + xCurr) / 2, (yPrev + yCurr) / 2);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      // Settling incoming snowflakes.
      for (const f of flakes) {
        ctx.save();
        ctx.globalAlpha = f.alpha;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Micro-slide snow grains cascading down drift slopes.
      for (const g of grains) {
        ctx.save();
        ctx.globalAlpha = g.alpha;
        ctx.fillStyle = '#f2f7ff';
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Subtle tiny ice sparkles on snow surface.
      for (let s = 0; s < 14; s++) {
        const idx = Math.floor(((s * 13 + 4) / 185) * (cols - 1));
        const sx = idx * stepX;
        const sy = H - frontH[idx] + 4;
        const shimmer = 0.22 + 0.4 * (0.5 + 0.5 * Math.sin(time * 2.1 + s * 1.9));
        ctx.fillStyle = `rgba(255, 255, 255, ${shimmer.toFixed(2)})`;
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }
    };

    if (reduced) {
      drawGround(0);
      window.addEventListener('resize', resize);
      return () => {
        registerGround(null);
        window.removeEventListener('resize', resize);
      };
    }

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;
    let slideCooldown = 2.6;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (active) {
        elapsed += dt;
        const stepX = W / (cols - 1);

        // Snowflakes land and permanently settle (up to max cap), gently thickening the snow ground.
        for (const f of flakes) {
          f.x += (f.vx + Math.sin(elapsed * 0.5 + f.y * 0.06) * 8) * dt;
          f.y += f.vy * dt;

          if (f.x < 0) f.x += W;
          else if (f.x > W) f.x -= W;

          const col = Math.max(0, Math.min(cols - 1, Math.round(f.x / stepX)));
          const groundY = H - frontH[col];
          if (f.y >= groundY) {
            if (frontH[col] < maxH[col]) {
              frontH[col] = Math.min(maxH[col], frontH[col] + 0.22);
              if (col > 0) frontH[col - 1] = Math.min(maxH[col - 1], frontH[col - 1] + 0.1);
              if (col < cols - 1) frontH[col + 1] = Math.min(maxH[col + 1], frontH[col + 1] + 0.1);
            }
            f.x = Math.random() * W;
            f.y = -2 - Math.random() * 14;
          }
        }

        // Smooth diffusion so snow drifts stay organic and continuous.
        for (let i = 1; i < cols - 1; i++) {
          frontH[i] = frontH[i] * 0.96 + (frontH[i - 1] + frontH[i + 1]) * 0.02;
        }

        // Periodic small snow slide from accumulated mounds near corners/ridges.
        slideCooldown -= dt;
        if (slideCooldown <= 0) {
          slideCooldown = 3.0 + Math.random() * 2.8;
          const fromLeft = Math.random() < 0.5;
          const peakCol = fromLeft ? 5 + Math.floor(Math.random() * 16) : cols - 6 - Math.floor(Math.random() * 16);
          const dir = fromLeft ? 1 : -1;
          const px = peakCol * stepX;
          const py = H - frontH[peakCol];
          frontH[peakCol] = Math.max(22, frontH[peakCol] - 2.6);

          for (let k = 0; k < 12; k++) {
            grains.push({
              x: px + (Math.random() - 0.5) * 16,
              y: py + Math.random() * 3,
              vx: dir * (14 + Math.random() * 26),
              vy: 8 + Math.random() * 18,
              r: 1.1 + Math.random() * 1.4,
              alpha: 0.8 + Math.random() * 0.2,
            });
          }
        }

        for (let i = grains.length - 1; i >= 0; i--) {
          const g = grains[i];
          g.vy += 80 * dt;
          g.vx *= 1 - 1.1 * dt;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          const col = Math.max(0, Math.min(cols - 1, Math.round(g.x / stepX)));
          if (g.y >= H - frontH[col] + 2) {
            frontH[col] = Math.min(maxH[col], frontH[col] + 0.1);
            grains.splice(i, 1);
          } else if (g.y > H || g.x < 0 || g.x > W) {
            grains.splice(i, 1);
          }
        }

        drawGround(elapsed);
        rafId = requestAnimationFrame(tick);
      } else {
        drawGround(elapsed);
      }
    };

    if (active) {
      rafId = requestAnimationFrame(tick);
    } else {
      drawGround(0);
    }

    window.addEventListener('resize', resize);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      registerGround(null);
      window.removeEventListener('resize', resize);
    };
  }, [active, reduced, registerGround]);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-[7px] z-[2] h-[136px] select-none overflow-visible"
    >
      {/* Left & Right ornate vintage street lamps, snow-capped rocks, and fairy-lit pines */}
      <GroundCornerScene side="left" />
      <GroundCornerScene side="right" />

      {/* Continuous snowy ground canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute bottom-0 left-0 z-[4]" />
    </div>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { StationBoard } from '@/components/junction/Signs';
import { useMotionState } from './useMotionState';
import { useHeroSnow } from './HeroSnowContext';

interface IncomingFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

/**
 * Metallic chain with interlocking links and a bolted eye-ring at the sign top.
 */
function HangingChain({ side }: { side: 'left' | 'right' }) {
  return (
    <svg
      width="22"
      height="54"
      viewBox="0 0 22 54"
      className="overflow-visible"
      fill="none"
    >
      <defs>
        <linearGradient id={`hf-chain-${side}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6a655e" />
          <stop offset="45%" stopColor="#d8d3ca" />
          <stop offset="100%" stopColor="#46413b" />
        </linearGradient>
      </defs>
      {/* Interlocking chain links */}
      {[0, 14, 28].map((y, idx) => (
        <g key={idx}>
          <rect
            x="6.5"
            y={y - 2}
            width="9"
            height="13"
            rx="4.5"
            stroke={`url(#hf-chain-${side})`}
            strokeWidth="2.4"
          />
          <line
            x1="11"
            y1={y + 8}
            x2="11"
            y2={y + 15}
            stroke="#c5bfb5"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </g>
      ))}
      {/* Eye-ring bolted into top of signboard */}
      <circle
        cx="11"
        cy="47"
        r="5.2"
        stroke={`url(#hf-chain-${side})`}
        strokeWidth="2.6"
      />
      <rect x="8.5" y="50" width="5" height="3.5" rx="1" fill="#3a352f" />
    </svg>
  );
}

/**
 * Wrap-around fairy lights (left edge, draped bottom swags, right edge) with warm glow halos,
 * matching the reference sign's warm amber glow.
 */
/** The grid the wire path and WRAP_BULBS are drawn on (the board's design size). */
const WIRE_W = 260;
const WIRE_H = 96;

const WRAP_BULBS = [
  // Left edge descending
  { x: -1, y: 18, delay: '0.2s', dur: '2.7s' },
  { x: -2, y: 46, delay: '1.1s', dur: '3.2s' },
  { x: 1, y: 74, delay: '0.5s', dur: '2.5s' },
  // Bottom draped wire left-to-right
  { x: 18, y: 98, delay: '0.9s', dur: '2.9s' },
  { x: 52, y: 103, delay: '0.1s', dur: '2.4s' },
  { x: 92, y: 98, delay: '1.4s', dur: '3.3s' },
  { x: 134, y: 103, delay: '0.6s', dur: '2.6s' },
  { x: 176, y: 98, delay: '1.7s', dur: '3.0s' },
  { x: 214, y: 102, delay: '0.4s', dur: '2.8s' },
  { x: 244, y: 96, delay: '1.2s', dur: '2.5s' },
  // Right edge ascending
  { x: 261, y: 72, delay: '0.8s', dur: '3.1s' },
  { x: 262, y: 44, delay: '1.5s', dur: '2.6s' },
  { x: 260, y: 16, delay: '0.3s', dur: '2.9s' },
  // Subtle warm points tucked along the top edge beneath snow
  { x: 46, y: 3, delay: '0.7s', dur: '3.4s', subtle: true },
  { x: 126, y: 2, delay: '1.3s', dur: '3.1s', subtle: true },
  { x: 204, y: 3, delay: '0.4s', dur: '3.5s', subtle: true },
];

const ICICLES = [
  { left: '5%', h: 20, w: 4.5 },
  { left: '12%', h: 28, w: 5.5 },
  { left: '19%', h: 13, w: 3.8 },
  { left: '34%', h: 11, w: 3.6 },
  { left: '50%', h: 9, w: 3.4 },
  { left: '66%', h: 12, w: 3.8 },
  { left: '83%', h: 27, w: 5.5 },
  { left: '90%', h: 18, w: 4.2 },
  { left: '95%', h: 11, w: 3.5 },
];

/**
 * Reference-accurate hanging "HACKATHON JN." signboard with metallic chains,
 * 3D sculpted snow cap with overhangs, wrap-around warm fairy lights, crystal icicles,
 * and snow-shedding physics connected to the hero snow ground.
 */
export default function ChristmasHangingSign({ openCount }: { openCount: number }) {
  const boardWrapRef = useRef<HTMLDivElement>(null);
  const swingRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [boardSize, setBoardSize] = useState({ w: 260, h: 96 });
  const { active, reduced } = useMotionState();
  const { emitAtClientPoint } = useHeroSnow();
  const emitRef = useRef(emitAtClientPoint);
  emitRef.current = emitAtClientPoint;

  useEffect(() => {
    const el = boardWrapRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (w > 0 && h > 0) {
        setBoardSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const swingEl = swingRef.current;
    const boardEl = boardWrapRef.current;
    if (!canvas || !boardEl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const padX = 28;
    const rodH = 52;
    const padTop = 36;
    const padBottom = 26;
    const W = boardSize.w + padX * 2;
    const H = padTop + boardSize.h + padBottom;
    const signLeft = padX;
    const signRight = padX + boardSize.w;
    const signTop = padTop;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1D snow heightfield across the top edge: starts lightly dusted, fills up, then slowly sheds.
    const bins = 34;
    const binW = boardSize.w / (bins - 1);
    const snowH = new Float32Array(bins);
    const baseFloor = new Float32Array(bins);
    const targetFull = new Float32Array(bins);
    for (let i = 0; i < bins; i++) {
      const u = i / (bins - 1);
      const dome = Math.sin(u * Math.PI) * 6.5 + Math.sin(u * Math.PI * 3.4) * 2.4;
      baseFloor[i] = 2.6 + Math.sin(u * Math.PI) * 1.4;
      targetFull[i] = 15.5 + dome; // ~22-24px thick sculpted snowbank when filled
      snowH[i] = baseFloor[i] + 1.2;
    }

    // Organic hanging snow drips along the top rim (kept strictly above HFJN & HACKATHON JN. text).
    const drips = [
      { u: 0.04, len: 13, w: 6 },
      { u: 0.16, len: 18, w: 7 },
      { u: 0.31, len: 9, w: 5 },
      { u: 0.48, len: 11, w: 5.5 },
      { u: 0.65, len: 10, w: 5 },
      { u: 0.80, len: 16, w: 6.5 },
      { u: 0.96, len: 11, w: 5 },
    ];

    const incoming: IncomingFlake[] = Array.from({ length: 18 }, () => ({
      x: signLeft - 10 + Math.random() * (boardSize.w + 20),
      y: Math.random() * signTop,
      vx: -4 + Math.random() * 8,
      vy: 24 + Math.random() * 24,
      r: 1.1 + Math.random() * 1.5,
      alpha: 0.55 + Math.random() * 0.4,
    }));

    let angle = 0;
    let omega = 0;
    let elapsed = 0;
    let phase: 'filling' | 'full_hold' | 'shedding' | 'empty_hold' = 'filling';
    let holdTimer = 0;
    let shedSide: 'left' | 'right' = 'right';
    let shedCursor = 0; // sweeps gradually across the sign while shedding
    let chunkEmitTimer = 0;
    let powderEmitTimer = 0;

    const draw = () => {
      ctx.clearRect(0, 0, W, H);

      // 1. Incoming flakes landing on top snow cap.
      for (const f of incoming) {
        ctx.save();
        ctx.globalAlpha = f.alpha;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Soft drop shadow cast beneath the snow overhang onto the yellow sign top edge.
      ctx.save();
      ctx.fillStyle = 'rgba(22, 19, 15, 0.28)';
      ctx.beginPath();
      ctx.ellipse(signLeft + boardSize.w / 2, signTop + 5, boardSize.w * 0.49, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 3. Sculpted 3D pillowy snow cap wrapping over the top corners + hanging snow drips.
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(signLeft - 6, signTop + 8);
      ctx.quadraticCurveTo(signLeft - 11, signTop - 2, signLeft - 2, signTop - snowH[0] * 0.72);
      for (let i = 0; i < bins; i++) {
        const x = signLeft + i * binW;
        const y = signTop - snowH[i];
        if (i === 0) {
          ctx.lineTo(x, y);
        } else {
          const px = signLeft + (i - 1) * binW;
          const py = signTop - snowH[i - 1];
          ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        }
      }
      ctx.lineTo(signRight + 2, signTop - snowH[bins - 1] * 0.72);
      ctx.quadraticCurveTo(signRight + 11, signTop - 2, signRight + 6, signTop + 8);

      // Right-to-left organic snow overhang & drips along the top rim (scale smoothly with stocked snow height).
      for (let d = drips.length - 1; d >= 0; d--) {
        const drip = drips[d];
        const dx = signLeft + drip.u * boardSize.w;
        const binH = snowH[Math.round(drip.u * (bins - 1))];
        const fillRatio = Math.max(0.15, Math.min(1.15, (binH - 2.5) / 18));
        const len = drip.len * fillRatio;
        ctx.lineTo(dx + drip.w, signTop + 2.5);
        ctx.quadraticCurveTo(dx + drip.w * 0.3, signTop + len * 0.9, dx, signTop + len);
        ctx.quadraticCurveTo(dx - drip.w * 0.3, signTop + len * 0.9, dx - drip.w, signTop + 2.5);
      }
      ctx.lineTo(signLeft - 6, signTop + 8);
      ctx.closePath();

      const snowGrad = ctx.createLinearGradient(0, signTop - 26, 0, signTop + 16);
      snowGrad.addColorStop(0, '#ffffff');
      snowGrad.addColorStop(0.5, '#eef5fd');
      snowGrad.addColorStop(0.82, '#c8dcef');
      snowGrad.addColorStop(1, '#98b4d0');
      ctx.fillStyle = snowGrad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Subtle snow puff resting on lower bottom wire.
      const puffY = signTop + boardSize.h + 4;
      ctx.fillStyle = '#e5effa';
      ctx.beginPath();
      ctx.ellipse(signLeft + boardSize.w * 0.56, puffY, 13, 3.2, 0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(signLeft + boardSize.w * 0.14, puffY - 1, 9, 2.6, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    if (reduced) {
      for (let i = 0; i < bins; i++) snowH[i] = targetFull[i];
      draw();
      if (swingEl) swingEl.style.transform = 'rotate(0deg)';
      return;
    }

    let rafId = 0;
    let last = performance.now();

    const emitSnowFromBin = (binIdx: number, kind: 'chunk' | 'flake', dirSign: number) => {
      const localX = signLeft + binIdx * binW;
      const localY = signTop - snowH[binIdx] * 0.3;
      const rect = boardEl.getBoundingClientRect();
      const scaleX = rect.width / boardSize.w;
      const scaleY = rect.height / boardSize.h;
      const clientX = rect.left + (localX - signLeft) * scaleX;
      const clientY = rect.top + (localY - signTop) * scaleY;

      if (kind === 'chunk') {
        emitRef.current(clientX, clientY, {
          vx: dirSign * (14 + Math.random() * 18) + (Math.random() - 0.5) * 14,
          vy: 24 + Math.random() * 14,
          rot: dirSign * 0.2,
          vRot: dirSign * (1.2 + Math.random() * 1.4),
          width: (10 + Math.random() * 6) * scaleX,
          height: (6 + Math.random() * 3) * scaleY,
          alpha: 0.94,
          kind: 'chunk',
        });
        omega += dirSign * 0.016;
      } else {
        emitRef.current(
          clientX + (Math.random() - 0.5) * 26 * scaleX,
          clientY + Math.random() * 6 * scaleY,
          {
            vx: dirSign * (4 + Math.random() * 18) + (Math.random() - 0.5) * 20,
            vy: 20 + Math.random() * 32,
            width: (2.2 + Math.random() * 2.0) * Math.max(0.7, scaleX),
            height: (2.2 + Math.random() * 2.0) * Math.max(0.7, scaleY),
            alpha: 0.78 + Math.random() * 0.2,
            kind: 'flake',
          }
        );
      }
    };

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (active) {
        elapsed += dt;

        // Incoming snowflakes fall onto the top snow surface; during 'filling' they actively build it up.
        for (const f of incoming) {
          f.x += (f.vx + Math.sin(elapsed * 1.2 + f.y * 0.05) * 8) * dt;
          f.y += f.vy * dt;

          const binIdx = Math.round((f.x - signLeft) / binW);
          const surfaceY = binIdx >= 0 && binIdx < bins ? signTop - snowH[binIdx] : signTop + 12;

          if (binIdx >= 0 && binIdx < bins && f.y >= surfaceY) {
            if (phase === 'filling') {
              snowH[binIdx] = Math.min(targetFull[binIdx], snowH[binIdx] + 0.5);
              if (binIdx > 0) snowH[binIdx - 1] = Math.min(targetFull[binIdx - 1], snowH[binIdx - 1] + 0.22);
              if (binIdx < bins - 1) snowH[binIdx + 1] = Math.min(targetFull[binIdx + 1], snowH[binIdx + 1] + 0.22);
            }
            f.x = signLeft - 8 + Math.random() * (boardSize.w + 16);
            f.y = -4 - Math.random() * 14;
          } else if (f.y > signTop + 16) {
            f.x = signLeft - 8 + Math.random() * (boardSize.w + 16);
            f.y = -4 - Math.random() * 14;
          }
        }

        if (phase === 'filling') {
          let filledCount = 0;
          for (let i = 0; i < bins; i++) {
            const domeRate = 1.65 + 0.65 * Math.sin((i / (bins - 1)) * Math.PI);
            snowH[i] = Math.min(targetFull[i], snowH[i] + dt * domeRate);
            if (snowH[i] >= targetFull[i] - 0.35) filledCount++;
          }
          // Once the top snowbank is completely filled, pause briefly so the full snow cap is visible before falling starts.
          if (filledCount >= bins - 2) {
            phase = 'full_hold';
            holdTimer = 1.4;
          }
        } else if (phase === 'full_hold') {
          holdTimer -= dt;
          if (holdTimer <= 0) {
            phase = 'shedding';
            shedCursor = 0;
            chunkEmitTimer = 0.08;
            powderEmitTimer = 0.02;
          }
        } else if (phase === 'shedding') {
          // Slowly advance a shedding wave across the snowbank over ~7-8 seconds so stocked snow decreases gradually, never all at once.
          shedCursor = Math.min(1.4, shedCursor + dt * 0.22);
          const dirSign = shedSide === 'right' ? 1 : -1;
          const activeBins: number[] = [];

          for (let i = 0; i < bins; i++) {
            const u = shedSide === 'right' ? 1 - i / (bins - 1) : i / (bins - 1);
            // Only bins reached by the gradual peel cursor slowly lose snow.
            if (u <= shedCursor && snowH[i] > baseFloor[i]) {
              const progress = Math.min(1, (shedCursor - u) * 2.2);
              const erodeRate = (1.6 + 1.4 * progress) * dt;
              snowH[i] = Math.max(baseFloor[i], snowH[i] - erodeRate);
              activeBins.push(i);
            }
          }

          // Emit falling snow chunks and gentle snow streams directly proportional to active shedding bins.
          if (activeBins.length > 0) {
            chunkEmitTimer -= dt;
            if (chunkEmitTimer <= 0) {
              chunkEmitTimer = 0.28 + Math.random() * 0.24;
              const pick = activeBins[Math.floor(Math.random() * activeBins.length)];
              emitSnowFromBin(pick, 'chunk', dirSign);
            }

            powderEmitTimer -= dt;
            if (powderEmitTimer <= 0) {
              powderEmitTimer = 0.065;
              const pick = activeBins[Math.floor(Math.random() * activeBins.length)];
              emitSnowFromBin(pick, 'flake', dirSign);
            }
          } else {
            phase = 'empty_hold';
            holdTimer = 0.9;
            shedSide = shedSide === 'right' ? 'left' : 'right';
          }
        } else if (phase === 'empty_hold') {
          holdTimer -= dt;
          if (holdTimer <= 0) {
            phase = 'filling';
          }
        }

        // Smooth spatial diffusion so the snow ridge always stays soft and natural.
        for (let i = 1; i < bins - 1; i++) {
          snowH[i] = snowH[i] * 0.92 + (snowH[i - 1] + snowH[i + 1]) * 0.04;
        }

        const breezeTarget = Math.sin(elapsed * 0.72) * 0.004 + Math.sin(elapsed * 1.3) * 0.002;
        const accel = -14.5 * (angle - breezeTarget) - 2.4 * omega;
        omega += accel * dt;
        angle += omega * dt;

        if (swingEl) {
          swingEl.style.transform = `rotate(${(angle * 180) / Math.PI}deg)`;
        }

        draw();
        rafId = requestAnimationFrame(step);
      } else {
        draw();
      }
    };

    canvas.style.left = `${-padX}px`;
    canvas.style.top = `${rodH - padTop}px`;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;

    if (active) {
      rafId = requestAnimationFrame(step);
    } else {
      draw();
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [active, reduced, boardSize]);

  return (
    <div
      className="pointer-events-none absolute -top-3 right-3 origin-top-right scale-[0.4] select-none sm:-top-2 sm:right-6 sm:scale-50 xl:right-8 xl:top-0 xl:scale-100"
      aria-hidden="true"
    >
      <div
        ref={swingRef}
        className="relative flex flex-col items-center will-change-transform"
        style={{ transformOrigin: 'top center' }}
      >
        {/* Metallic hanging chains */}
        <div className="flex w-[260px] justify-between px-9">
          <HangingChain side="left" />
          <HangingChain side="right" />
        </div>

        {/* Original yellow HACKATHON JN. signboard */}
        <div ref={boardWrapRef} className="relative">
          <StationBoard
            en="Hackathon Jn."
            code="HFJN"
            note={`${openCount} open now`}
            size="lg"
          />

          {/* Wrap-around fairy-light wire along left, bottom swags, and right edges. The wire and
              bulbs are drawn on a WIRE_W x WIRE_H grid and stretched to the measured board, so they
              stay on its edges instead of crossing the lettering when the board is wider. */}
          <svg
            width={boardSize.w}
            height={boardSize.h}
            viewBox={`0 0 ${WIRE_W} ${WIRE_H}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 overflow-visible"
            fill="none"
          >
            <path
              d="M 0 10 C -5 34, -4 62, 1 88 Q 28 103 54 102 Q 94 95 134 103 Q 176 95 216 102 Q 242 101 259 88 C 264 62, 265 34, 260 10"
              stroke="#3b2f22"
              strokeWidth="1.5"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* Warm glowing fairy bulbs around left, bottom, right, and snow-edge */}
          {WRAP_BULBS.map((b, i) => (
            <span
              key={i}
              className="hf-fairy-dot pointer-events-none absolute"
              style={
                {
                  left: `${(b.x / WIRE_W) * 100}%`,
                  top: `${(b.y / WIRE_H) * 100}%`,
                  width: b.subtle ? '4px' : '7px',
                  height: b.subtle ? '4px' : '7px',
                  opacity: b.subtle ? 0.65 : undefined,
                  '--fairy-delay': `-${b.delay}`,
                  '--fairy-dur': b.dur,
                } as React.CSSProperties
              }
            />
          ))}

          {/* Sharp translucent crystal icicles hanging underneath */}
          <div className="pointer-events-none absolute inset-x-0 top-full">
            {ICICLES.map((ic, idx) => (
              <svg
                key={idx}
                width={ic.w * 2}
                height={ic.h}
                viewBox={`0 0 ${ic.w * 2} ${ic.h}`}
                style={{ left: ic.left }}
                className="absolute top-[-1px]"
              >
                <defs>
                  <linearGradient id={`hf-icicle-${idx}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
                    <stop offset="50%" stopColor="#d4e8fb" stopOpacity="0.72" />
                    <stop offset="100%" stopColor="#94bce3" stopOpacity="0.48" />
                  </linearGradient>
                </defs>
                <path
                  d={`M 0 0 Q ${ic.w * 0.42} ${ic.h * 0.4} ${ic.w} ${ic.h} Q ${ic.w * 1.58} ${ic.h * 0.4} ${ic.w * 2} 0 Z`}
                  fill={`url(#hf-icicle-${idx})`}
                />
                <path
                  d={`M ${ic.w * 0.38} 1 L ${ic.w * 0.94} ${ic.h * 0.88}`}
                  stroke="rgba(255,255,255,0.82)"
                  strokeWidth={0.9}
                  strokeLinecap="round"
                />
              </svg>
            ))}
          </div>
        </div>

        {/* Canvas for sculpted snow cap, overhang drips, and incoming snowflakes */}
        <canvas ref={canvasRef} className="pointer-events-none absolute" />
      </div>
    </div>
  );
}

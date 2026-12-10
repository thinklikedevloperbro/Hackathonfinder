'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useMotionState } from './useMotionState';
import { useHeroSnow } from './HeroSnowContext';

interface Point {
  x: number;
  y: number;
}

interface BulbSpec {
  id: number;
  x: number;
  y: number;
  angleDeg: number;
  warmWhite: boolean;
  baseBrightness: number;
  twinkleDur: number;
  twinkleDelay: number;
}

interface WireSegment {
  p0: Point;
  c: Point;
  p1: Point;
  isTop: boolean;
}

function quadPoint(p0: Point, c: Point, p1: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * c.x + t * t * p1.x,
    y: mt * mt * p0.y + 2 * mt * t * c.y + t * t * p1.y,
  };
}

function quadTangentAngle(p0: Point, c: Point, p1: Point, t: number): number {
  const dx = 2 * (1 - t) * (c.x - p0.x) + 2 * t * (p1.x - c.x);
  const dy = 2 * (1 - t) * (c.y - p0.y) + 2 * t * (p1.y - c.y);
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

/** Deterministic pseudo-random helper so SSR/hydration and renders stay consistent. */
function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function buildFrameGeometry(W: number, H: number, padX: number, padTop: number, padBottom: number, compact: boolean) {
  // Inner frame corners sit safely outside the H1 text bounding box.
  const left = compact ? 5 : 8;
  const right = W - (compact ? 5 : 8);
  const top = compact ? 5 : 8;
  const bottom = H - (compact ? 5 : 8);

  const segments: WireSegment[] = [];
  const clips: Point[] = [];

  // Top edge: natural catenary swags between clips, never dipping into the text box.
  const topCount = compact ? 3 : 5;
  const topMaxSag = Math.max(3, padTop - top - 3);
  for (let i = 0; i < topCount; i++) {
    const t0 = i / topCount;
    const t1 = (i + 1) / topCount;
    const x0 = left + (right - left) * t0;
    const x1 = left + (right - left) * t1;
    const y0 = top + (i === 0 ? 1 : (hash01(i + 1) - 0.5) * 2);
    const y1 = top + (i === topCount - 1 ? 1 : (hash01(i + 2) - 0.5) * 2);
    const sag = Math.min(topMaxSag, 3.5 + hash01(i + 11) * 3.5);
    const p0 = { x: x0, y: y0 };
    const p1 = { x: x1, y: y1 };
    const c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 + sag };
    segments.push({ p0, c, p1, isTop: true });
    clips.push(p0);
  }
  clips.push({ x: right, y: top + 1 });

  // Right edge: slight outward/inward drape.
  const sideCount = compact ? 1 : 2;
  const sideMaxSag = Math.max(2, padX - 10);
  for (let i = 0; i < sideCount; i++) {
    const t0 = i / sideCount;
    const t1 = (i + 1) / sideCount;
    const y0 = top + 1 + (bottom - top - 2) * t0;
    const y1 = top + 1 + (bottom - top - 2) * t1;
    const sag = Math.min(sideMaxSag, 3 + hash01(i + 21) * 3);
    segments.push({
      p0: { x: right, y: y0 },
      c: { x: right + (i % 2 === 0 ? 1.5 : -sag * 0.45), y: (y0 + y1) / 2 },
      p1: { x: right, y: y1 },
      isTop: false,
    });
  }
  clips.push({ x: right, y: bottom });

  // Bottom edge: right-to-left swags curving gently downward below text.
  const botCount = compact ? 3 : 5;
  const botMaxSag = Math.max(3, padBottom - 7);
  for (let i = 0; i < botCount; i++) {
    const t0 = i / botCount;
    const t1 = (i + 1) / botCount;
    const x0 = right - (right - left) * t0;
    const x1 = right - (right - left) * t1;
    const y0 = bottom - (hash01(i + 31) * 1.5);
    const y1 = bottom - (hash01(i + 32) * 1.5);
    const sag = Math.min(botMaxSag, 3.5 + hash01(i + 41) * 4);
    const p0 = { x: x0, y: y0 };
    const p1 = { x: x1, y: y1 };
    const c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 + sag };
    segments.push({ p0, c, p1, isTop: false });
    if (i > 0) clips.push(p0);
  }
  clips.push({ x: left, y: bottom });

  // Left edge: bottom-to-top.
  for (let i = 0; i < sideCount; i++) {
    const t0 = i / sideCount;
    const t1 = (i + 1) / sideCount;
    const y0 = bottom - (bottom - top - 1) * t0;
    const y1 = bottom - (bottom - top - 1) * t1;
    const sag = Math.min(sideMaxSag, 3 + hash01(i + 51) * 3);
    segments.push({
      p0: { x: left, y: y0 },
      c: { x: left - (i % 2 === 0 ? 1.5 : -sag * 0.45), y: (y0 + y1) / 2 },
      p1: { x: left, y: y1 },
      isTop: false,
    });
  }

  const wirePath = segments
    .map((s, idx) => `${idx === 0 ? `M ${s.p0.x.toFixed(1)} ${s.p0.y.toFixed(1)}` : ''} Q ${s.c.x.toFixed(1)} ${s.c.y.toFixed(1)} ${s.p1.x.toFixed(1)} ${s.p1.y.toFixed(1)}`)
    .join(' ');

  // Distribute bulbs naturally along the segments.
  const bulbs: BulbSpec[] = [];
  let bulbId = 0;
  segments.forEach((seg, segIdx) => {
    const isHorizontal = segIdx < topCount || (segIdx >= topCount + sideCount && segIdx < topCount + sideCount + botCount);
    const perSeg = compact ? (isHorizontal ? 2 : 1) : isHorizontal ? 3 : 2;
    for (let j = 0; j < perSeg; j++) {
      const t = (j + 0.55) / perSeg;
      const pt = quadPoint(seg.p0, seg.c, seg.p1, t);
      const tangent = quadTangentAngle(seg.p0, seg.c, seg.p1, t);
      // Point bulbs slightly outward/downward from the wire so they never overlap letters.
      let angleDeg = 0;
      if (segIdx < topCount) {
        // Top strand: tilt slightly upward/sideways away from headline or small dangle above cap-height.
        angleDeg = tangent * 0.3 + (bulbId % 2 === 0 ? -160 : 165);
      } else if (segIdx < topCount + sideCount) {
        // Right strand: point outward right.
        angleDeg = -85 + (hash01(bulbId + 7) - 0.5) * 26;
      } else if (segIdx < topCount + sideCount + botCount) {
        // Bottom strand: point downward.
        angleDeg = 0 + (hash01(bulbId + 13) - 0.5) * 28;
      } else {
        // Left strand: point outward left.
        angleDeg = 90 + (hash01(bulbId + 19) - 0.5) * 26;
      }

      bulbs.push({
        id: bulbId,
        x: pt.x,
        y: pt.y,
        angleDeg,
        warmWhite: bulbId % 3 === 1,
        baseBrightness: 0.72 + hash01(bulbId + 73) * 0.28,
        twinkleDur: 2.3 + hash01(bulbId + 97) * 2.5,
        twinkleDelay: hash01(bulbId + 131) * 4.2,
      });
      bulbId++;
    }
  });

  const topSegments = segments.filter((s) => s.isTop);

  return { wirePath, clips, bulbs, topSegments, left, right, top, bottom };
}

interface FallingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

interface SlidingChunk {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  alpha: number;
}

/**
 * Realistic Christmas lighting & corner snow-accumulation frame around the hero headline.
 * Measures the headline box cleanly so decorations frame the text without covering letters.
 */
export default function HeadlineLights({ children }: { children: React.ReactNode }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState<{ w: number; h: number; compact: boolean }>({ w: 0, h: 0, compact: false });
  const [chaseIdx, setChaseIdx] = useState<number | null>(null);
  const { active, reduced } = useMotionState();
  const { emitAtClientPoint } = useHeroSnow();
  const emitRef = useRef(emitAtClientPoint);
  emitRef.current = emitAtClientPoint;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const compact = window.innerWidth < 640;
      setBox((prev) =>
        Math.abs(prev.w - rect.width) < 1 && Math.abs(prev.h - rect.height) < 1 && prev.compact === compact
          ? prev
          : { w: rect.width, h: rect.height, compact }
      );
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  const padX = box.compact ? 12 : 24;
  const padTop = box.compact ? 14 : 22;
  const padBottom = box.compact ? 12 : 18;
  const W = box.w > 0 ? Math.round(box.w + padX * 2) : 0;
  const H = box.h > 0 ? Math.round(box.h + padTop + padBottom) : 0;

  const geom = useMemo(() => {
    if (W <= 0 || H <= 0) return null;
    return buildFrameGeometry(W, H, padX, padTop, padBottom, box.compact);
  }, [W, H, padX, padTop, padBottom, box.compact]);

  // Occasional gentle sequential light wave around the headline strand.
  useEffect(() => {
    if (!active || !geom || geom.bulbs.length === 0) {
      setChaseIdx(null);
      return;
    }
    const total = geom.bulbs.length;
    let stepTimer: ReturnType<typeof setInterval> | null = null;
    const cycleTimer = setInterval(() => {
      let step = 0;
      setChaseIdx(0);
      if (stepTimer) clearInterval(stepTimer);
      stepTimer = setInterval(() => {
        step++;
        if (step >= total + 3) {
          if (stepTimer) clearInterval(stepTimer);
          stepTimer = null;
          setChaseIdx(null);
        } else {
          setChaseIdx(step);
        }
      }, 75);
    }, 10500);

    return () => {
      clearInterval(cycleTimer);
      if (stepTimer) clearInterval(stepTimer);
    };
  }, [active, geom]);

  // Canvas snow accumulation on the top wire, evergreen corners, and upper rim of the headline frame.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !geom || W <= 0 || H <= 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bins = geom.topSegments.length;
    // Track accumulated snow thickness & gradual fill/shed state per top wire swag + corners.
    const wireSnow = new Float32Array(bins).fill(3.0);
    const wirePhase = Array.from({ length: bins }, (): 'filling' | 'shedding' => 'filling');
    const wireCooldown = new Float32Array(bins).fill(0);
    const wireFloor = 2.6;
    const wireThreshold = box.compact ? 8.5 : 13.0;
    let leftCornerSnow = 3.2;
    let leftPhase: 'filling' | 'shedding' = 'filling';
    let leftCooldown = 0;
    let rightCornerSnow = 3.2;
    let rightPhase: 'filling' | 'shedding' = 'filling';
    let rightCooldown = 0;

    const particles: FallingParticle[] = [];
    const chunks: SlidingChunk[] = [];

    const drawSnowFrame = () => {
      ctx.clearRect(0, 0, W, H);

      // Draw smooth snow ridges settled along each top wire catenary curve.
      geom.topSegments.forEach((seg, idx) => {
        const thick = wireSnow[idx];
        if (thick <= 0.4) return;
        ctx.save();
        ctx.beginPath();
        const steps = 12;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const pt = quadPoint(seg.p0, seg.c, seg.p1, t);
          const arch = Math.sin(t * Math.PI);
          const yTop = pt.y - thick * arch * 0.9;
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, yTop);
        }
        for (let i = steps; i >= 0; i--) {
          const t = i / steps;
          const pt = quadPoint(seg.p0, seg.c, seg.p1, t);
          ctx.lineTo(pt.x, pt.y + 0.8);
        }
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, seg.p0.y - thick, 0, seg.p0.y + 4);
        grad.addColorStop(0, 'rgba(250, 253, 255, 0.92)');
        grad.addColorStop(1, 'rgba(205, 224, 245, 0.72)');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      });

      // Soft snow caps on the evergreen corner clusters (top-left & bottom-right).
      const drawTuft = (cx: number, cy: number, rx: number, amount: number) => {
        if (amount <= 0.4) return;
        ctx.save();
        ctx.fillStyle = 'rgba(244, 249, 255, 0.94)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, Math.min(9.5, 2.5 + amount * 0.75), -0.18, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawTuft(geom.left + 8, geom.top + 3, box.compact ? 12 : 20, leftCornerSnow);
      drawTuft(geom.right - 8, geom.top + 3, box.compact ? 12 : 20, rightCornerSnow);

      // Sculpted snow pillow wisps resting along the upper rim of the title frame (strictly above letters).
      ctx.save();
      const rimGrad = ctx.createLinearGradient(0, padTop - 9, 0, padTop);
      rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      rimGrad.addColorStop(1, 'rgba(186, 212, 240, 0.5)');
      ctx.fillStyle = rimGrad;
      for (let i = 0; i < 6; i++) {
        const px = padX + (box.w * (i + 0.5)) / 6;
        const rw = box.compact ? 22 : 44;
        const rh = box.compact ? 2.6 : 4.2;
        ctx.beginPath();
        ctx.ellipse(px, padTop - 3, rw, rh, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Sliding snow chunks.
      for (const c of chunks) {
        ctx.save();
        ctx.globalAlpha = c.alpha;
        ctx.fillStyle = '#f1f7ff';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.w, c.h, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Scattered micro-particles from sliding snow.
      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    if (reduced) {
      drawSnowFrame();
      return;
    }

    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (active) {
        // Gradually fill top wire segments, then slowly shed snow while reducing stocked thickness smoothly.
        const rect = canvas.getBoundingClientRect();
        for (let i = 0; i < bins; i++) {
          if (wirePhase[i] === 'filling') {
            wireSnow[i] += dt * (0.9 + hash01(i + Math.floor(now * 0.001)) * 0.4);
            if (wireSnow[i] >= wireThreshold) {
              wirePhase[i] = 'shedding';
              wireCooldown[i] = 0;
            }
          } else {
            wireSnow[i] = Math.max(wireFloor, wireSnow[i] - dt * 1.45);
            wireCooldown[i] -= dt;
            if (wireCooldown[i] <= 0) {
              wireCooldown[i] = 0.28 + Math.random() * 0.22;
              const seg = geom.topSegments[i];
              const pt = quadPoint(seg.p0, seg.c, seg.p1, 0.25 + Math.random() * 0.5);
              if (Math.random() < 0.45) {
                chunks.push({
                  x: pt.x,
                  y: pt.y,
                  vx: (Math.random() - 0.5) * 18,
                  vy: 20 + Math.random() * 14,
                  w: 3.4 + Math.random() * 2.2,
                  h: 1.8 + Math.random() * 1.1,
                  alpha: 0.88,
                });
              }
              const count = box.compact ? 2 : 3;
              for (let k = 0; k < count; k++) {
                particles.push({
                  x: pt.x + (Math.random() - 0.5) * 14,
                  y: pt.y + (Math.random() - 0.5) * 4,
                  vx: (Math.random() - 0.5) * 28,
                  vy: 14 + Math.random() * 26,
                  r: 0.9 + Math.random() * 1.1,
                  alpha: 0.72 + Math.random() * 0.2,
                });
              }
              emitRef.current(rect.left + pt.x + (Math.random() - 0.5) * 10, rect.top + pt.y, {
                vx: (Math.random() - 0.5) * 20,
                vy: 26 + Math.random() * 20,
                width: 2.2 + Math.random() * 1.6,
                height: 2.2 + Math.random() * 1.6,
                alpha: 0.75,
                kind: 'flake',
              });
            }
            if (wireSnow[i] <= wireFloor + 0.05) {
              wirePhase[i] = 'filling';
            }
          }
        }

        if (leftPhase === 'filling') {
          leftCornerSnow += dt * 0.72;
          if (leftCornerSnow >= 9.2) leftPhase = 'shedding';
        } else {
          leftCornerSnow = Math.max(2.6, leftCornerSnow - dt * 1.2);
          leftCooldown -= dt;
          if (leftCooldown <= 0) {
            leftCooldown = 0.25;
            particles.push({
              x: geom.left + 4 + Math.random() * 14,
              y: geom.top + 6,
              vx: -10 + Math.random() * 16,
              vy: 16 + Math.random() * 26,
              r: 1 + Math.random() * 1.1,
              alpha: 0.78,
            });
          }
          if (leftCornerSnow <= 2.65) leftPhase = 'filling';
        }

        if (rightPhase === 'filling') {
          rightCornerSnow += dt * 0.68;
          if (rightCornerSnow >= 9.2) rightPhase = 'shedding';
        } else {
          rightCornerSnow = Math.max(2.6, rightCornerSnow - dt * 1.2);
          rightCooldown -= dt;
          if (rightCooldown <= 0) {
            rightCooldown = 0.25;
            particles.push({
              x: geom.right - 14 + Math.random() * 14,
              y: geom.top + 6,
              vx: -6 + Math.random() * 18,
              vy: 16 + Math.random() * 26,
              r: 1 + Math.random() * 1.1,
              alpha: 0.78,
            });
          }
          if (rightCornerSnow <= 2.65) rightPhase = 'filling';
        }

        // Update falling chunks & scattered particles (fade cleanly so they never obscure headline text).
        for (let i = chunks.length - 1; i >= 0; i--) {
          const c = chunks[i];
          c.vy += 120 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.alpha -= dt * 1.55;
          if (c.alpha <= 0 || c.y > H + 10) chunks.splice(i, 1);
        }
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.vy += 70 * dt;
          p.vx *= 1 - 0.6 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.alpha -= dt * 0.85;
          if (p.alpha <= 0 || p.y > H + 12) particles.splice(i, 1);
        }

        drawSnowFrame();
        rafId = requestAnimationFrame(tick);
      } else {
        drawSnowFrame();
      }
    };

    if (active) {
      rafId = requestAnimationFrame(tick);
    } else {
      drawSnowFrame();
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [active, reduced, geom, W, H, padX, padTop, box.w, box.compact]);

  return (
    <div ref={wrapRef} className="relative block w-fit max-w-full">
      {children}

      {geom && W > 0 && H > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute select-none"
          style={{
            left: -padX,
            top: -padTop,
            width: W,
            height: H,
          }}
        >
          <svg
            width={W}
            height={H}
            viewBox={`0 0 ${W} ${H}`}
            className="overflow-visible"
            fill="none"
          >
            <defs>
              <radialGradient id="hf-glow-yellow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffd859" stopOpacity="0.65" />
                <stop offset="45%" stopColor="#ffc629" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#ffc629" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="hf-glow-white" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fff7e0" stopOpacity="0.6" />
                <stop offset="45%" stopColor="#ffe5a3" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#ffe5a3" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Dark insulated electrical wire following natural catenary curves */}
            <path
              d={geom.wirePath}
              stroke="#1f2923"
              strokeWidth={box.compact ? 1.6 : 2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={geom.wirePath}
              stroke="rgba(255,255,255,0.1)"
              strokeWidth={0.6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Small dark attachment clips along the frame */}
            {geom.clips.map((c, idx) => (
              <rect
                key={idx}
                x={c.x - 2}
                y={c.y - 2}
                width={4}
                height={4}
                rx={1}
                fill="#2e312d"
              />
            ))}

            {/* Warm-yellow and warm-white Christmas bulbs */}
            {geom.bulbs.map((b) => {
              const inChase =
                chaseIdx !== null && Math.abs(chaseIdx - b.id) <= 1;
              const chaseOpacity =
                chaseIdx === null
                  ? 1
                  : chaseIdx === b.id
                    ? 1
                    : Math.abs(chaseIdx - b.id) === 1
                      ? 0.35
                      : 0.78;
              const glowR = box.compact ? 12 : 17;
              return (
                <g
                  key={b.id}
                  transform={`translate(${b.x.toFixed(1)}, ${b.y.toFixed(1)}) rotate(${b.angleDeg.toFixed(1)})`}
                  style={{
                    opacity: inChase ? chaseOpacity : 1,
                    transition: 'opacity 140ms ease',
                  }}
                >
                  <g
                    className="hf-xmas-bulb"
                    style={
                      {
                        '--bulb-base': b.baseBrightness.toFixed(2),
                        '--twinkle-dur': `${b.twinkleDur.toFixed(2)}s`,
                        '--twinkle-delay': `-${b.twinkleDelay.toFixed(2)}s`,
                      } as React.CSSProperties
                    }
                  >
                    {/* Warm light diffusion halo */}
                    <circle
                      cx={0}
                      cy={8}
                      r={glowR}
                      fill={b.warmWhite ? 'url(#hf-glow-white)' : 'url(#hf-glow-yellow)'}
                    />
                    {/* Socket collar */}
                    <rect x={-1.8} y={-0.5} width={3.6} height={3.5} rx={0.8} fill="#253328" />
                    {/* Teardrop glass bulb */}
                    <path
                      d="M -2.3 3 C -3.1 5.5, -2.5 9.6, 0 10.6 C 2.5 9.6, 3.1 5.5, 2.3 3 Z"
                      fill={b.warmWhite ? '#fff4d4' : '#ffd24c'}
                    />
                    {/* Bright inner filament */}
                    <ellipse
                      cx={0}
                      cy={6.4}
                      rx={0.9}
                      ry={2.1}
                      fill={b.warmWhite ? '#ffffff' : '#fff6cc'}
                      opacity={0.9}
                    />
                  </g>
                </g>
              );
            })}

            {/* Evergreen corner branch: top-left */}
            <g
              transform={`translate(${geom.left}, ${geom.top}) scale(${box.compact ? 0.65 : 1})`}
            >
              <path
                d="M -6 8 C -2 2, 8 -2, 22 -3 M -4 11 C 2 8, 10 8, 17 10 M -2 2 C -4 -4, 4 -10, 14 -12"
                stroke="#163a28"
                strokeWidth={2.2}
                strokeLinecap="round"
              />
              {[
                { x: 2, y: -2, r: -35, l: 11, c: '#1b4731' },
                { x: 7, y: -4, r: -18, l: 12, c: '#255c40' },
                { x: 13, y: -3, r: -8, l: 10, c: '#1f4f37' },
                { x: 0, y: 4, r: 22, l: 10, c: '#1d4b34' },
                { x: 6, y: 6, r: 15, l: 9, c: '#296547' },
                { x: -3, y: 1, r: -65, l: 10, c: '#22563c' },
              ].map((n, i) => (
                <path
                  key={i}
                  d={`M ${n.x} ${n.y} l ${n.l} -2.5 M ${n.x} ${n.y} l ${n.l * 0.9} 2.5`}
                  stroke={n.c}
                  strokeWidth={2.1}
                  strokeLinecap="round"
                  transform={`rotate(${n.r} ${n.x} ${n.y})`}
                />
              ))}
              {/* Subtle snow dusting on needles */}
              <path
                d="M 1 -4 Q 7 -7 14 -4"
                stroke="rgba(240,248,255,0.65)"
                strokeWidth={1.6}
                strokeLinecap="round"
              />
            </g>

            {/* Evergreen corner branch: bottom-right */}
            <g
              transform={`translate(${geom.right}, ${geom.bottom}) rotate(180) scale(${box.compact ? 0.65 : 1})`}
            >
              <path
                d="M -6 8 C -2 2, 8 -2, 22 -3 M -4 11 C 2 8, 10 8, 17 10 M -2 2 C -4 -4, 4 -10, 14 -12"
                stroke="#163a28"
                strokeWidth={2.2}
                strokeLinecap="round"
              />
              {[
                { x: 2, y: -2, r: -35, l: 11, c: '#1b4731' },
                { x: 7, y: -4, r: -18, l: 12, c: '#255c40' },
                { x: 13, y: -3, r: -8, l: 10, c: '#1f4f37' },
                { x: 0, y: 4, r: 22, l: 10, c: '#1d4b34' },
                { x: 6, y: 6, r: 15, l: 9, c: '#296547' },
              ].map((n, i) => (
                <path
                  key={i}
                  d={`M ${n.x} ${n.y} l ${n.l} -2.5 M ${n.x} ${n.y} l ${n.l * 0.9} 2.5`}
                  stroke={n.c}
                  strokeWidth={2.1}
                  strokeLinecap="round"
                  transform={`rotate(${n.r} ${n.x} ${n.y})`}
                />
              ))}
            </g>

            {/* Subtle evergreen sprig + red Christmas bow attached to upper-right clip */}
            <g
              transform={`translate(${geom.right - (box.compact ? 14 : 26)}, ${geom.top + 1}) scale(${box.compact ? 0.72 : 1})`}
            >
              {/* Small supporting evergreen sprig */}
              <path d="M -14 0 L 14 -2 M -6 -3 L 4 -8 M -4 3 L 8 4" stroke="#1f513b" strokeWidth={2.3} strokeLinecap="round" />
              {/* Ribbon tails */}
              <path d="M -1 2 C -5 8, -9 12, -12 15 L -7 14 L -4 10 Z" fill="#9c1b14" />
              <path d="M 2 2 C 6 8, 10 11, 13 14 L 8 13 L 4 9 Z" fill="#b32018" />
              {/* Left & right bow loops */}
              <path
                d="M 0 0 C -6 -9, -17 -7, -14 1 C -12 5, -5 4, 0 1 Z"
                fill="#c8261d"
                stroke="#7f1510"
                strokeWidth={0.7}
              />
              <path
                d="M 0 0 C 6 -9, 17 -7, 14 1 C 12 5, 5 4, 0 1 Z"
                fill="#d62c22"
                stroke="#7f1510"
                strokeWidth={0.7}
              />
              {/* Soft ribbon highlights */}
              <path d="M -11 -2 Q -7 -5 -3 -1" stroke="#ee6a61" strokeWidth={0.8} strokeOpacity={0.55} strokeLinecap="round" />
              <path d="M 3 -1 Q 7 -5 11 -2" stroke="#ee6a61" strokeWidth={0.8} strokeOpacity={0.55} strokeLinecap="round" />
              {/* Center knot */}
              <rect x={-2.8} y={-2.5} width={5.6} height={5} rx={1.8} fill="#a71e17" stroke="#6f110c" strokeWidth={0.6} />
            </g>
          </svg>

          {/* Snow accumulation & slide-off physics layer around the headline */}
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0"
            style={{ width: W, height: H }}
          />
        </div>
      )}
    </div>
  );
}

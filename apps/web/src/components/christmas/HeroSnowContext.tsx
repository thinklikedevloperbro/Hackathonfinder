'use client';

import { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import { useMotionState } from './useMotionState';

export interface HeroFallingChunk {
  /** X position relative to the hero section (px). */
  x: number;
  /** Y position relative to the hero section (px). */
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  width: number;
  height: number;
  alpha: number;
  kind: 'chunk' | 'flake';
}

interface HeroSnowContextValue {
  /** Emits a falling snow chunk or particle in viewport/client coordinates to travel down and land on the hero ground. */
  emitAtClientPoint: (clientX: number, clientY: number, opts?: Partial<Omit<HeroFallingChunk, 'x' | 'y'>>) => void;
  /** Registers the ground landing callback (returns ground Y for a given hero-relative X, and deposits snow on impact). */
  registerGround: (
    handler: ((heroX: number, amount: number) => number) | null
  ) => void;
}

const HeroSnowContext = createContext<HeroSnowContextValue>({
  emitAtClientPoint: () => {},
  registerGround: () => {},
});

export function useHeroSnow() {
  return useContext(HeroSnowContext);
}

/**
 * Wraps the hero section to connect snow shedding from the hanging sign and headline lights
 * directly to the snowy ground at the bottom of the hero so falling snow physically lands on the land.
 */
export function HeroSnowStage({ children }: { children: React.ReactNode }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chunksRef = useRef<HeroFallingChunk[]>([]);
  const groundHandlerRef = useRef<((heroX: number, amount: number) => number) | null>(null);
  const { active, reduced } = useMotionState();

  const registerGround = useCallback(
    (handler: ((heroX: number, amount: number) => number) | null) => {
      groundHandlerRef.current = handler;
    },
    []
  );

  const emitAtClientPoint = useCallback(
    (clientX: number, clientY: number, opts?: Partial<Omit<HeroFallingChunk, 'x' | 'y'>>) => {
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (chunksRef.current.length > 180) {
        chunksRef.current.splice(0, chunksRef.current.length - 180);
      }
      chunksRef.current.push({
        x,
        y,
        vx: opts?.vx ?? (Math.random() - 0.5) * 24,
        vy: opts?.vy ?? 35 + Math.random() * 25,
        rot: opts?.rot ?? 0,
        vRot: opts?.vRot ?? (Math.random() - 0.5) * 2.5,
        width: opts?.width ?? 10,
        height: opts?.height ?? 6,
        alpha: opts?.alpha ?? 0.94,
        kind: opts?.kind ?? 'chunk',
      });
    },
    []
  );

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W = stage.clientWidth;
    let H = stage.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      W = stage.clientWidth;
      H = stage.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(stage);

    if (reduced) {
      return () => ro.disconnect();
    }

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (active) {
        elapsed += dt;
        const list = chunksRef.current;
        ctx.clearRect(0, 0, W, H);

        const defaultGroundY = H - 22;

        for (let i = list.length - 1; i >= 0; i--) {
          const c = list[i];
          const wind = Math.sin(elapsed * 0.45 + c.y * 0.01) * 14;
          if (c.kind === 'chunk') {
            c.vy += 170 * dt;
            c.vx = c.vx * (1 - 0.35 * dt) + wind * 0.15 * dt;
            c.rot += c.vRot * dt;
          } else {
            c.vy = Math.min(130, c.vy + 55 * dt);
            c.vx = c.vx * (1 - 0.65 * dt) + wind * 0.4 * dt;
          }
          c.x += c.vx * dt;
          c.y += c.vy * dt;

          const groundY = groundHandlerRef.current
            ? groundHandlerRef.current(c.x, 0)
            : defaultGroundY;

          if (c.y >= groundY) {
            if (groundHandlerRef.current) {
              groundHandlerRef.current(c.x, c.kind === 'chunk' ? 1.35 : 0.25);
            }
            // Spawn tiny powder splash particles right on the ground surface when a chunk lands.
            if (c.kind === 'chunk') {
              for (let k = 0; k < 7; k++) {
                list.push({
                  x: c.x + (Math.random() - 0.5) * 14,
                  y: groundY - 2,
                  vx: (Math.random() - 0.5) * 46,
                  vy: -24 - Math.random() * 28,
                  rot: 0,
                  vRot: 0,
                  width: 2.2 + Math.random() * 1.8,
                  height: 2.2 + Math.random() * 1.8,
                  alpha: 0.85,
                  kind: 'flake',
                });
              }
            }
            list.splice(i, 1);
            continue;
          }

          if (c.x < -40 || c.x > W + 40 || c.y > H + 20) {
            list.splice(i, 1);
            continue;
          }

          ctx.save();
          ctx.globalAlpha = c.alpha;
          ctx.translate(c.x, c.y);
          if (c.kind === 'chunk') {
            ctx.rotate(c.rot);
            const g = ctx.createLinearGradient(0, -c.height * 0.6, 0, c.height * 0.6);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(1, '#c8dcf2');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.ellipse(0, 0, c.width / 2, c.height / 2, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#f8fbff';
            ctx.beginPath();
            ctx.arc(0, 0, c.width * 0.55, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        rafId = requestAnimationFrame(tick);
      }
    };

    if (active) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [active, reduced]);

  return (
    <HeroSnowContext.Provider value={{ emitAtClientPoint, registerGround }}>
      <div ref={stageRef} className="relative">
        {children}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[15]"
        />
      </div>
    </HeroSnowContext.Provider>
  );
}

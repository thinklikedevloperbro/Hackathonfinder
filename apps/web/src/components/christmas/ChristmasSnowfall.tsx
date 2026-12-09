'use client';

import { useEffect, useRef } from 'react';
import { useMotionState } from './useMotionState';
import { getSnowSprites } from './snowSprites';

type Layer = 'back' | 'mid' | 'front';
type SpriteKind = 'soft' | 'bokeh' | 'crystal';

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftBase: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  angle: number;
  spin: number;
  alpha: number;
  layer: Layer;
  sprite: SpriteKind;
  windFactor: number;
}

function targetFlakeCount(width: number): number {
  if (width < 640) return 46;
  if (width < 1024) return 84;
  return 132;
}

function spawnFlake(width: number, height: number, randomY: boolean): Snowflake {
  const roll = Math.random();
  let layer: Layer = 'mid';
  if (roll < 0.46) layer = 'back';
  else if (roll > 0.84) layer = 'front';

  if (layer === 'back') {
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -10 - Math.random() * 40,
      radius: 1.2 + Math.random() * 1.3,
      speedY: 22 + Math.random() * 20,
      driftBase: -4 + Math.random() * 8,
      swayAmp: 6 + Math.random() * 8,
      swayFreq: 0.45 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI * 2,
      spin: (-0.4 + Math.random() * 0.8),
      alpha: 0.22 + Math.random() * 0.2,
      layer,
      sprite: 'soft',
      windFactor: 0.45,
    };
  }

  if (layer === 'front') {
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -18 - Math.random() * 60,
      radius: 4.2 + Math.random() * 3.4,
      speedY: 58 + Math.random() * 34,
      driftBase: -8 + Math.random() * 16,
      swayAmp: 14 + Math.random() * 16,
      swayFreq: 0.6 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      angle: Math.random() * Math.PI * 2,
      spin: (-0.9 + Math.random() * 1.8),
      alpha: 0.28 + Math.random() * 0.24,
      layer,
      sprite: 'bokeh',
      windFactor: 1.25,
    };
  }

  const isCrystal = Math.random() < 0.28;
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -12 - Math.random() * 50,
    radius: isCrystal ? 3.2 + Math.random() * 2.2 : 2.1 + Math.random() * 1.8,
    speedY: 36 + Math.random() * 26,
    driftBase: -6 + Math.random() * 12,
    swayAmp: 10 + Math.random() * 14,
    swayFreq: 0.5 + Math.random() * 0.55,
    phase: Math.random() * Math.PI * 2,
    angle: Math.random() * Math.PI * 2,
    spin: isCrystal ? (-1.2 + Math.random() * 2.4) : (-0.5 + Math.random() * 1.0),
    alpha: 0.42 + Math.random() * 0.28,
    layer,
    sprite: isCrystal ? 'crystal' : 'soft',
    windFactor: 0.85,
  };
}

/**
 * Full-page GPU-friendly Canvas snowfall with depth layers, blurred foreground particles,
 * natural wind gusts, rotation, and scroll continuity.
 */
export default function ChristmasSnowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { active, reduced } = useMotionState();
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites = getSnowSprites();
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const target = targetFlakeCount(width);
      while (flakes.length < target) flakes.push(spawnFlake(width, height, true));
      if (flakes.length > target) flakes.length = target;
    };

    const flakes: Snowflake[] = [];
    resize();

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const img = sprites[f.sprite];
        const size = f.radius * 2.4;
        ctx.globalAlpha = f.alpha;
        if (f.sprite === 'crystal') {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.angle);
          ctx.drawImage(img, -size / 2, -size / 2, size, size);
          ctx.restore();
        } else {
          ctx.drawImage(img, f.x - size / 2, f.y - size / 2, size, size);
        }
      }
      ctx.globalAlpha = 1;
    };

    if (reduced) {
      // Static gentle snow crystals when prefers-reduced-motion is enabled.
      flakes.forEach((f) => {
        f.alpha *= 0.65;
      });
      drawFrame();
      window.addEventListener('resize', resize);
      return () => window.removeEventListener('resize', resize);
    }

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastScrollY = window.scrollY;

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (activeRef.current) {
        elapsed += dt;
        const scrollY = window.scrollY;
        const scrollDelta = scrollY - lastScrollY;
        lastScrollY = scrollY;

        // Smooth natural wind breeze with slight gusts and altitude-based eddy turbulence.
        const wind = Math.sin(elapsed * 0.28) * 16 + Math.sin(elapsed * 0.71) * 8 + Math.cos(elapsed * 0.13) * 10;

        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          const eddy = Math.sin(elapsed * 0.9 + f.y * 0.008 + f.x * 0.004) * (f.layer === 'front' ? 12 : 6);
          const sway = Math.cos(elapsed * f.swayFreq + f.phase) * f.swayAmp;
          f.x += (f.driftBase + wind * f.windFactor + sway + eddy) * dt;
          f.y += (f.speedY + Math.sin(elapsed * f.swayFreq * 0.8 + f.phase) * 4.5) * dt;

          // Subtle parallax offset on scroll so snowfall feels anchored in 3D space across sections.
          if (scrollDelta !== 0) {
            const parallax = f.layer === 'front' ? 0.22 : f.layer === 'mid' ? 0.1 : 0.04;
            f.y -= scrollDelta * parallax;
          }

          f.angle += f.spin * dt;

          // Wrap around horizontally and vertically.
          if (f.x < -24) f.x = width + 24;
          else if (f.x > width + 24) f.x = -24;

          if (f.y > height + 24) {
            f.y = -18 - Math.random() * 24;
            f.x = Math.random() * width;
          } else if (f.y < -60) {
            f.y = height + 16;
          }
        }
        drawFrame();
      } else {
        lastScrollY = window.scrollY;
        drawFrame();
      }

      if (activeRef.current) {
        rafId = requestAnimationFrame(step);
      } else {
        rafId = 0;
      }
    };

    const startOrStop = () => {
      if (activeRef.current) {
        if (!rafId) {
          lastTime = performance.now();
          lastScrollY = window.scrollY;
          rafId = requestAnimationFrame(step);
        }
      } else {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        drawFrame();
      }
    };

    startOrStop();
    window.addEventListener('resize', resize);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, reduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[42]"
    />
  );
}

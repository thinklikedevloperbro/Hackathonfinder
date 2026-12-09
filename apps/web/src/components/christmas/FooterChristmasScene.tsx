'use client';

import { useEffect, useRef, useState } from 'react';
import { useMotionState } from './useMotionState';
import { getSnowSprites } from './snowSprites';
import SantaSleigh from './SantaSleigh';
import ChristmasTreeAndGifts from './ChristmasTreeAndGifts';

interface FooterFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  sprite: 'soft' | 'crystal';
  angle: number;
  spin: number;
}

interface GoldSparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  life: number;
  maxLife: number;
}

interface BranchDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

function footerFlakeCount(width: number): number {
  if (width < 640) return 18;
  if (width < 1024) return 30;
  return 46;
}

/**
 * Orchestrates the footer Christmas layers:
 * - Layer 2: Uneven snow-covered ground & Christmas tree with gifts on the right.
 * - Layer 3: Santa Claus & reindeer sleigh flying right-to-left across the upper footer.
 * - Layer 4: Snowfall, golden sleigh stardust trail, and occasional branch snow drops.
 * Pauses automatically when scrolled offscreen, tab is hidden, or motion is reduced/paused.
 */
export default function FooterChristmasScene() {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sleighRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const { active, reduced } = useMotionState();

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: '120px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites = getSnowSprites();
    let W = root.clientWidth || window.innerWidth;
    let H = root.clientHeight || 360;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const cols = 120;
    const groundH = new Float32Array(cols);
    const maxGroundH = new Float32Array(cols);

    const initGround = () => {
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1);
        // Uneven snow ground along footer bottom; builds higher around tree & gifts on the right.
        const rightTreeMound = Math.exp(-Math.pow((u - 0.91) / 0.09, 2)) * 16;
        const leftSoftMound = Math.exp(-Math.pow((u - 0.08) / 0.12, 2)) * 7;
        const ripple =
          Math.sin(u * Math.PI * 6.5) * 2.8 +
          Math.cos(u * Math.PI * 13.0) * 1.4;
        const base = (W < 640 ? 9 : 13) + rightTreeMound + leftSoftMound + ripple;
        groundH[i] = Math.max(6, base);
        maxGroundH[i] = Math.min(W < 640 ? 24 : 38, groundH[i] + 7);
      }
    };
    initGround();

    const flakes: FooterFlake[] = [];
    const sparkles: GoldSparkle[] = [];
    const branchDrops: BranchDrop[] = [];

    const syncSize = () => {
      W = root.clientWidth || window.innerWidth;
      H = root.clientHeight || 360;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const target = footerFlakeCount(W);
      while (flakes.length < target) {
        const isCrystal = Math.random() < 0.22;
        flakes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: -6 + Math.random() * 12,
          vy: 20 + Math.random() * 24,
          r: isCrystal ? 2.8 + Math.random() * 2.0 : 1.4 + Math.random() * 2.1,
          alpha: 0.35 + Math.random() * 0.45,
          swayAmp: 6 + Math.random() * 10,
          swayFreq: 0.5 + Math.random() * 0.6,
          phase: Math.random() * Math.PI * 2,
          sprite: isCrystal ? 'crystal' : 'soft',
          angle: Math.random() * Math.PI * 2,
          spin: (-0.8 + Math.random() * 1.6),
        });
      }
      if (flakes.length > target) flakes.length = target;
    };
    syncSize();

    const ro = new ResizeObserver(syncSize);
    ro.observe(root);

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const stepX = W / (cols - 1);

      // 1. Snowfall particles across the footer.
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const img = sprites[f.sprite];
        const size = f.r * 2.4;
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

      // 2. Golden stardust trail behind Santa's sleigh.
      for (let i = 0; i < sparkles.length; i++) {
        const s = sparkles[i];
        const ratio = 1 - s.life / s.maxLife;
        ctx.save();
        ctx.globalAlpha = s.alpha * ratio;
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2.6);
        g.addColorStop(0, '#fff9d6');
        g.addColorStop(0.45, '#ffc629');
        g.addColorStop(1, 'rgba(255, 198, 41, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. Occasional snow drops falling from Christmas tree branches.
      for (let i = 0; i < branchDrops.length; i++) {
        const b = branchDrops[i];
        ctx.save();
        ctx.globalAlpha = b.alpha;
        ctx.fillStyle = '#eef6ff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Back ridge of uneven snow-covered ground along footer bottom.
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1);
        const y = H - (groundH[i] + 5 + Math.sin(u * Math.PI * 5 + 1.2) * 2.2);
        ctx.lineTo(i * stepX, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      const backGrad = ctx.createLinearGradient(0, H - 44, 0, H);
      backGrad.addColorStop(0, 'rgba(155, 182, 212, 0.36)');
      backGrad.addColorStop(1, 'rgba(72, 92, 118, 0.5)');
      ctx.fillStyle = backGrad;
      ctx.fill();
      ctx.restore();

      // 5. Foreground uneven snow ground collecting around the tree and gifts.
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H - groundH[0]);
      for (let i = 1; i < cols; i++) {
        const px = (i - 1) * stepX;
        const py = H - groundH[i - 1];
        const cx = i * stepX;
        const cy = H - groundH[i];
        ctx.quadraticCurveTo(px, py, (px + cx) / 2, (py + cy) / 2);
      }
      ctx.lineTo(W, H - groundH[cols - 1]);
      ctx.lineTo(W, H);
      ctx.closePath();

      const fgGrad = ctx.createLinearGradient(0, H - 36, 0, H);
      fgGrad.addColorStop(0, '#f9fcff');
      fgGrad.addColorStop(0.5, '#e2eefb');
      fgGrad.addColorStop(1, '#b6cde7');
      ctx.fillStyle = fgGrad;
      ctx.fill();

      // Subtle moonlit highlight along top ridge.
      ctx.beginPath();
      ctx.moveTo(0, H - groundH[0]);
      for (let i = 1; i < cols; i++) {
        const px = (i - 1) * stepX;
        const py = H - groundH[i - 1];
        const cx = i * stepX;
        const cy = H - groundH[i];
        ctx.quadraticCurveTo(px, py, (px + cx) / 2, (py + cy) / 2);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    };

    if (reduced) {
      draw();
      return () => ro.disconnect();
    }

    const shouldRun = active && inView;
    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;
    let sparkleTimer = 0;
    let branchDropTimer = 1.8;

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (shouldRun) {
        elapsed += dt;
        const stepX = W / (cols - 1);
        const wind = Math.sin(elapsed * 0.35) * 14 + Math.cos(elapsed * 0.8) * 6;

        // Update snowfall & settle on uneven bottom ground.
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          const sway = Math.cos(elapsed * f.swayFreq + f.phase) * f.swayAmp;
          f.x += (f.vx + wind + sway) * dt;
          f.y += f.vy * dt;
          f.angle += f.spin * dt;

          if (f.x < -12) f.x = W + 12;
          else if (f.x > W + 12) f.x = -12;

          const col = Math.max(0, Math.min(cols - 1, Math.round(f.x / stepX)));
          if (f.y >= H - groundH[col]) {
            if (groundH[col] < maxGroundH[col]) {
              groundH[col] = Math.min(maxGroundH[col], groundH[col] + 0.14);
            }
            f.y = -8 - Math.random() * 14;
            f.x = Math.random() * W;
          }
        }

        // Smooth snow ground drift.
        for (let i = 1; i < cols - 1; i++) {
          groundH[i] = groundH[i] * 0.96 + (groundH[i - 1] + groundH[i + 1]) * 0.02;
        }

        // Emit golden stardust behind Santa's sleigh when within footer bounds.
        sparkleTimer -= dt;
        if (sparkleTimer <= 0 && sleighRef.current) {
          sparkleTimer = W < 640 ? 0.11 : 0.055;
          const sRect = sleighRef.current.getBoundingClientRect();
          const fRect = root.getBoundingClientRect();
          // Tail of sleigh is near the right edge of the SantaSleigh SVG (~85% across).
          const tailX = sRect.left - fRect.left + sRect.width * 0.85;
          const tailY = sRect.top - fRect.top + sRect.height * 0.58;
          if (tailX > -20 && tailX < W + 20) {
            sparkles.push({
              x: tailX + (Math.random() - 0.5) * 10,
              y: tailY + (Math.random() - 0.5) * 10,
              vx: 10 + Math.random() * 18,
              vy: 4 + Math.random() * 16,
              r: 1.2 + Math.random() * 1.4,
              alpha: 0.9,
              life: 0,
              maxLife: 0.75 + Math.random() * 0.55,
            });
          }
        }

        for (let i = sparkles.length - 1; i >= 0; i--) {
          const s = sparkles[i];
          s.life += dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.life >= s.maxLife) sparkles.splice(i, 1);
        }

        // Occasional snow falling from the right-side Christmas tree branches.
        branchDropTimer -= dt;
        if (branchDropTimer <= 0) {
          branchDropTimer = 2.0 + Math.random() * 2.4;
          const treeBaseRight = W < 640 ? 18 : 34;
          const treeSpan = W < 640 ? 75 : 135;
          const dropX = W - treeBaseRight - Math.random() * treeSpan;
          const dropY = H - (W < 640 ? 55 : 115) - Math.random() * 45;
          const count = W < 640 ? 3 : 5;
          for (let k = 0; k < count; k++) {
            branchDrops.push({
              x: dropX + (Math.random() - 0.5) * 18,
              y: dropY + (Math.random() - 0.5) * 10,
              vx: (Math.random() - 0.5) * 14,
              vy: 22 + Math.random() * 20,
              r: 1.1 + Math.random() * 1.4,
              alpha: 0.85,
            });
          }
        }

        for (let i = branchDrops.length - 1; i >= 0; i--) {
          const b = branchDrops[i];
          b.vy += 45 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          const col = Math.max(0, Math.min(cols - 1, Math.round(b.x / stepX)));
          if (b.y >= H - groundH[col]) {
            groundH[col] = Math.min(maxGroundH[col], groundH[col] + 0.12);
            branchDrops.splice(i, 1);
          } else if (b.y > H) {
            branchDrops.splice(i, 1);
          }
        }

        draw();
        rafId = requestAnimationFrame(step);
      } else {
        draw();
      }
    };

    if (shouldRun) {
      rafId = requestAnimationFrame(step);
    } else {
      draw();
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [active, reduced, inView]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 select-none overflow-hidden"
    >
      {/* Layer 2: Christmas tree & gifts on the right */}
      <ChristmasTreeAndGifts />

      {/* Layer 3: Santa Claus & reindeer sleigh flying right-to-left in upper footer */}
      <SantaSleigh sleighRef={sleighRef} />

      {/* Layer 4: Snowfall particles, sleigh stardust trail, branch snow & bottom ground accumulation */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-[3]" />
    </div>
  );
}

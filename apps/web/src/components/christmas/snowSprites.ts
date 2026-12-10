export interface SnowSprites {
  soft: HTMLCanvasElement;
  bokeh: HTMLCanvasElement;
  crystal: HTMLCanvasElement;
}

let cachedSprites: SnowSprites | null = null;

/**
 * Pre-renders reusable snowflake sprites onto tiny offscreen canvases so animation loops
 * never pay per-frame radial gradient or blur filter costs.
 */
export function getSnowSprites(): SnowSprites {
  if (cachedSprites) return cachedSprites;

  const make = (size: number, draw: (ctx: CanvasRenderingContext2D, c: number) => void) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (ctx) draw(ctx, size / 2);
    return c;
  };

  const soft = make(32, (ctx, center) => {
    const g = ctx.createRadialGradient(center, center, 0, center, center, center);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.5, 'rgba(244, 249, 255, 0.85)');
    g.addColorStop(0.85, 'rgba(225, 238, 255, 0.25)');
    g.addColorStop(1, 'rgba(225, 238, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(center, center, center, 0, Math.PI * 2);
    ctx.fill();
  });

  const bokeh = make(48, (ctx, center) => {
    const g = ctx.createRadialGradient(center, center, 0, center, center, center);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.32, 'rgba(245, 250, 255, 0.65)');
    g.addColorStop(0.68, 'rgba(225, 239, 255, 0.2)');
    g.addColorStop(1, 'rgba(225, 239, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(center, center, center, 0, Math.PI * 2);
    ctx.fill();
  });

  const crystal = make(40, (ctx, center) => {
    ctx.save();
    ctx.translate(center, center);
    ctx.strokeStyle = 'rgba(248, 252, 255, 0.92)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.8;
    const arm = center * 0.72;
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -arm);
      ctx.moveTo(0, -arm * 0.55);
      ctx.lineTo(-arm * 0.24, -arm * 0.76);
      ctx.moveTo(0, -arm * 0.55);
      ctx.lineTo(arm * 0.24, -arm * 0.76);
      ctx.stroke();
    }
    ctx.restore();
  });

  cachedSprites = { soft, bokeh, crystal };
  return cachedSprites;
}

import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';

export const FONT_DISPLAY = '"Space Grotesk Variable", "Space Grotesk", system-ui, sans-serif';
export const FONT_MONO = '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace';

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return [c, ctx];
}

export function toTexture(canvas: HTMLCanvasElement, anisotropy = 4): CanvasTexture {
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

export interface LabelOptions {
  width?: number;
  height?: number;
  background?: string;
  color?: string;
  accent?: string;
  /** Lines from top to bottom: [text, sizePx, font?, color?] */
  lines: ReadonlyArray<readonly [string, number, string?, string?]>;
  align?: CanvasTextAlign;
  padding?: number;
  border?: boolean;
}

/** Draws stacked lines of text into a texture (chip tops, holograms, blocks). */
export function labelTexture(o: LabelOptions): Texture {
  const w = o.width ?? 512;
  const h = o.height ?? 256;
  const [c, ctx] = makeCanvas(w, h);
  if (o.background) {
    ctx.fillStyle = o.background;
    ctx.fillRect(0, 0, w, h);
  }
  if (o.border) {
    ctx.strokeStyle = o.accent ?? '#ffffff55';
    ctx.lineWidth = Math.max(2, w / 160);
    ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - ctx.lineWidth * 2, h - ctx.lineWidth * 2);
  }
  const align = o.align ?? 'center';
  const pad = o.padding ?? w * 0.06;
  const x = align === 'center' ? w / 2 : align === 'left' ? pad : w - pad;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const total = o.lines.reduce((s, l) => s + l[1] * 1.25, 0);
  let y = (h - total) / 2;
  for (const [text, size, font, color] of o.lines) {
    ctx.font = `${size}px ${font ?? FONT_DISPLAY}`;
    ctx.fillStyle = color ?? o.color ?? '#ffffff';
    y += (size * 1.25) / 2;
    fitText(ctx, text, x, y, w - pad * 2);
    y += (size * 1.25) / 2;
  }
  return toTexture(c);
}

/** fillText that shrinks horizontally if the text would overflow. */
export function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number): void {
  const m = ctx.measureText(text).width;
  if (m <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  ctx.save();
  const s = maxWidth / m;
  ctx.translate(x, y);
  ctx.scale(s, 1);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** Soft radial glow used for ground rings and light pools. */
export function glowTexture(color = '#ffffff', inner = 0.0, size = 256): Texture {
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, size * inner * 0.5, size / 2, size / 2, size / 2);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return toTexture(c, 1);
}

/** A ring with a soft edge (for zone halos). */
export function ringTexture(color = '#ffffff', size = 512): Texture {
  const [c, ctx] = makeCanvas(size, size);
  const r = size / 2;
  const g = ctx.createRadialGradient(r, r, r * 0.62, r, r, r);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.55, color);
  g.addColorStop(0.62, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  // Tick marks like a dial.
  ctx.strokeStyle = color;
  ctx.lineWidth = size / 220;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r0 = r * (i % 6 === 0 ? 0.5 : 0.55);
    ctx.beginPath();
    ctx.moveTo(r + Math.cos(a) * r0, r + Math.sin(a) * r0);
    ctx.lineTo(r + Math.cos(a) * r * 0.59, r + Math.sin(a) * r * 0.59);
    ctx.stroke();
  }
  return toTexture(c, 4);
}

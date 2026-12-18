/**
 * Pure helpers for the hero glyph-matrix portrait.
 * Kept DOM-light so the mapping logic can be unit tested.
 */

/** Glyph ramp, darkest → brightest. Index 0 is the faint "off" dot. */
export const GLYPHS = ["dot", "ring", "eq", "star", "pct", "hash", "block"] as const;
export type Glyph = (typeof GLYPHS)[number];
export const GLYPH_COUNT = GLYPHS.length;

export interface Grid {
  cols: number;
  rows: number;
  cell: number; // CSS px per cell
}

/** Cell size by rendered width: denser cells on small screens keep detail. */
export function cellSizeFor(widthPx: number): number {
  if (widthPx <= 300) return 6;
  if (widthPx <= 440) return 7;
  return 8;
}

export function gridFor(widthPx: number, heightPx: number): Grid {
  const cell = cellSizeFor(widthPx);
  return {
    cell,
    // Ceil so the grid fully covers the frame (edge cells are clipped);
    // no strip of photo or empty panel shows at the margins.
    cols: Math.max(1, Math.ceil(widthPx / cell)),
    rows: Math.max(1, Math.ceil(heightPx / cell)),
  };
}

/** Rec. 709 luma from 0–255 RGB, returned 0–1. */
export function luma(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/**
 * Stretch the luminance histogram to [0,1] using low/high percentiles,
 * then apply gamma so mid-tones spread across the glyph ramp.
 */
export function normalize(values: Float32Array, gamma = 0.9, lowPct = 0.03, highPct = 0.98): Float32Array {
  const sorted = Float32Array.from(values).sort();
  const lo = sorted[Math.floor((sorted.length - 1) * lowPct)] ?? 0;
  const hi = sorted[Math.floor((sorted.length - 1) * highPct)] ?? 1;
  const span = hi - lo || 1;
  const out = new Float32Array(values.length);
  for (let i = 0; i < values.length; i++) {
    const v = Math.min(1, Math.max(0, (values[i] - lo) / span));
    out[i] = Math.pow(v, gamma);
  }
  return out;
}

/** Map a 0–1 level to a glyph index. */
export function glyphIndex(level: number): number {
  const clamped = Math.min(1, Math.max(0, level));
  return Math.min(GLYPH_COUNT - 1, Math.floor(clamped * GLYPH_COUNT));
}

/**
 * Per-cell reveal delay (0–1) for the intro: center first, outward,
 * with a little deterministic jitter so the edge isn't a perfect circle.
 */
export function introDelays(cols: number, rows: number, jitter = 0.18): Float32Array {
  const out = new Float32Array(cols * rows);
  const cx = (cols - 1) / 2;
  const cy = (rows - 1) / 2;
  const maxD = Math.hypot(cx, cy) || 1;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const d = Math.hypot(x - cx, y - cy) / maxD;
      const n = hash2(x, y) * jitter;
      out[y * cols + x] = Math.min(1, d * (1 - jitter) + n);
    }
  }
  return out;
}

/** Per-cell random clear order (0–1) for the dissolve back to the photo. */
export function clearDelays(cols: number, rows: number): Float32Array {
  const out = new Float32Array(cols * rows);
  for (let i = 0; i < out.length; i++) out[i] = hash2(i % cols, Math.floor(i / cols) + 997);
  return out;
}

/** True when sampled luminance has real detail (guards a blank/failed sample). */
export function hasContrast(values: Float32Array, minSpread = 0.05): boolean {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return hi - lo >= minSpread;
}

/** Cheap deterministic hash → [0,1). */
export function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/* ── Canvas-only helpers (not unit tested) ── */

/**
 * Load a standalone copy of the photo for pixel sampling. Reading from a
 * fresh, fully decoded Image avoids engines (notably iOS Safari) that hand
 * back an empty bitmap for an async-decoded <img> still in layout.
 */
export async function loadSampleImage(src: string): Promise<HTMLImageElement> {
  const im = new Image();
  im.decoding = "sync";
  im.src = src;
  await im.decode();
  return im;
}

/** Sample an image into cols×rows raw luminance values (object-fit: cover crop). */
export function sampleRaw(img: CanvasImageSource & { naturalWidth: number; naturalHeight: number }, grid: Grid) {
  const { cols, rows } = grid;
  const c = document.createElement("canvas");
  c.width = cols;
  c.height = rows;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return new Float32Array(cols * rows);
  // Cover-fit in destination space. Only the aspect ratio is used, because a
  // srcset image's naturalWidth is density-corrected while drawImage source
  // coordinates are in bitmap pixels, so a source rect would crop wrongly.
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(cols / iw, rows / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, (cols - dw) / 2, (rows - dh) / 2, dw, dh);
  const data = ctx.getImageData(0, 0, cols, rows).data;
  const out = new Float32Array(cols * rows);
  for (let i = 0; i < out.length; i++) out[i] = luma(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  return out;
}

/**
 * Pre-render every glyph once into a horizontal sprite sheet.
 * Glyphs are drawn with paths so no font loading is involved.
 */
export function buildAtlas(cell: number, dpr: number, fg: string, dim: string): HTMLCanvasElement {
  const px = Math.round(cell * dpr);
  const atlas = document.createElement("canvas");
  atlas.width = px * GLYPH_COUNT;
  atlas.height = px;
  const ctx = atlas.getContext("2d");
  if (!ctx) return atlas;
  GLYPHS.forEach((g, i) => {
    ctx.save();
    ctx.translate(i * px, 0);
    ctx.scale(px / 10, px / 10); // draw in a 10×10 box
    drawGlyph(ctx, g, g === "dot" ? dim : fg);
    ctx.restore();
  });
  return atlas;
}

function drawGlyph(ctx: CanvasRenderingContext2D, g: Glyph, color: string) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  switch (g) {
    case "dot":
      ctx.beginPath();
      ctx.arc(5, 5, 0.9, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "ring":
      ctx.beginPath();
      ctx.arc(5, 5, 2.2, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case "eq":
      line(2.2, 3.8, 7.8, 3.8);
      line(2.2, 6.2, 7.8, 6.2);
      break;
    case "star":
      line(5, 2, 5, 8);
      line(2.4, 3.5, 7.6, 6.5);
      line(2.4, 6.5, 7.6, 3.5);
      break;
    case "pct":
      line(2.5, 7.8, 7.5, 2.2);
      ctx.beginPath();
      ctx.arc(3, 3, 1.1, 0, Math.PI * 2);
      ctx.arc(7, 7, 1.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "hash":
      line(3.8, 1.8, 3.4, 8.2);
      line(6.6, 1.8, 6.2, 8.2);
      line(1.8, 3.8, 8.2, 3.8);
      line(1.8, 6.2, 8.2, 6.2);
      break;
    case "block":
      ctx.fillRect(1.2, 1.2, 7.6, 7.6);
      ctx.clearRect(2.6, 2.6, 4.8, 4.8);
      ctx.fillRect(3.8, 3.8, 2.4, 2.4);
      break;
  }
}

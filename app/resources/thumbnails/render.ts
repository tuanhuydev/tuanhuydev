import { hash2 } from "../landing/components/HeroPortrait/matrixEngine";
import { DESIGN_H, DESIGN_W, type Ease, type Key, type Layer, type Point, type ThumbnailSpec } from "./types";

/* ── Motion ── */

const easeFn: Record<Ease, (p: number) => number> = {
  linear: (p) => p,
  inOut: (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2),
  out: (p) => 1 - Math.pow(1 - p, 3),
  step: (p) => (p < 1 ? 0 : 1),
};

/** The value of a keyframe track at loop time t (0–1). */
export function valueAt(keys: Key[], t: number, ease: Ease = "inOut"): number {
  if (!keys.length) return 0;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      const p = t1 === t0 ? 1 : (t - t0) / (t1 - t0);
      return v0 + (v1 - v0) * easeFn[ease](p);
    }
  }
  return keys[keys.length - 1][1];
}

/** The layer with every animated property set to its value at loop time t. */
export function resolveLayer<T extends Layer>(layer: T, t: number): T {
  if (!layer.motion?.length) return layer;
  const out: Record<string, unknown> = { ...layer };
  for (const m of layer.motion) out[m.prop] = valueAt(m.keys, t, m.ease);
  return out as T;
}

/* ── Geometry ── */

function pathLength(points: Point[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++)
    len += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return len;
}

/** The point a share `at` (0–1) of the way along a polyline. */
export function pointAlong(points: Point[], at: number): Point {
  if (points.length < 2) return points[0] ?? [0, 0];
  let remaining = Math.min(1, Math.max(0, at)) * pathLength(points);
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const seg = Math.hypot(x1 - x0, y1 - y0);
    if (remaining <= seg || i === points.length - 1) {
      const p = seg ? Math.min(1, remaining / seg) : 1;
      return [x0 + (x1 - x0) * p, y0 + (y1 - y0) * p];
    }
    remaining -= seg;
  }
  return points[points.length - 1];
}

/** The first share `progress` of a polyline, as its own polyline. */
function partialPath(points: Point[], progress: number): Point[] {
  if (progress >= 1) return points;
  const target = Math.max(0, progress) * pathLength(points);
  const out: Point[] = [points[0]];
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const seg = Math.hypot(x1 - x0, y1 - y0);
    if (walked + seg >= target) {
      const p = seg ? (target - walked) / seg : 0;
      out.push([x0 + (x1 - x0) * p, y0 + (y1 - y0) * p]);
      return out;
    }
    out.push(points[i]);
    walked += seg;
  }
  return out;
}

/* ── Drawing ── */

/**
 * Draw the scene at loop time t into a cols×rows canvas, one pixel per glyph cell. The `fg` tone goes in the
 * red channel and `accent` in green, so one read gives both. The 16:9 design box covers the canvas.
 */
export function drawScene(ctx: CanvasRenderingContext2D, spec: ThumbnailSpec, t: number, cols: number, rows: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, cols, rows);
  ctx.globalCompositeOperation = "lighter";

  const scale = Math.max(cols / DESIGN_W, rows / DESIGN_H);
  const offX = (cols - DESIGN_W * scale) / 2;
  const offY = (rows - DESIGN_H * scale) / 2;
  const frameNo = Math.floor(t * spec.duration * 8);

  for (const raw of spec.layers) {
    const layer = resolveLayer(raw, t);
    const level = Math.min(1, Math.max(0, layer.level ?? 1));
    if (level <= 0) continue;
    const color = layer.tone === "accent" ? `rgba(0,255,0,${level})` : `rgba(255,0,0,${level})`;

    if (layer.kind === "sparkle") {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = color;
      const seed = layer.seed ?? 0;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          // Each cell re-rolls at its own moment, so the field shimmers instead of flashing all at once.
          const tick = Math.floor(frameNo / 3 + hash2(x, y + seed) * 7);
          if (hash2(x + tick * 13, y + seed) < layer.density) ctx.fillRect(x, y, 1, 1);
        }
      }
      continue;
    }

    ctx.setTransform(scale, 0, 0, scale, offX, offY);
    const [ox, oy] = layer.origin ?? [DESIGN_W / 2, DESIGN_H / 2];
    ctx.translate(ox + (layer.dx ?? 0), oy + (layer.dy ?? 0));
    if (layer.rotate) ctx.rotate(layer.rotate * Math.PI * 2);
    if (layer.scale !== undefined && layer.scale !== 1) ctx.scale(layer.scale, layer.scale);
    ctx.translate(-ox, -oy);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    switch (layer.kind) {
      case "circle": {
        ctx.beginPath();
        ctx.arc(layer.x, layer.y, Math.max(0, layer.r), 0, Math.PI * 2);
        if (layer.stroke) {
          ctx.lineWidth = layer.stroke;
          ctx.stroke();
        } else ctx.fill();
        break;
      }
      case "rect": {
        ctx.beginPath();
        ctx.roundRect(layer.x, layer.y, Math.max(0, layer.w), Math.max(0, layer.h), layer.radius ?? 0);
        if (layer.stroke) {
          ctx.lineWidth = layer.stroke;
          ctx.stroke();
        } else ctx.fill();
        break;
      }
      case "path": {
        const pts = partialPath(layer.points, layer.progress ?? 1);
        if (pts.length < 2) break;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        if (layer.closed && (layer.progress ?? 1) >= 1) ctx.closePath();
        if (layer.fill) ctx.fill();
        else {
          ctx.lineWidth = layer.width;
          ctx.stroke();
        }
        break;
      }
      case "travel": {
        const [x, y] = pointAlong(layer.points, layer.at);
        ctx.beginPath();
        ctx.arc(x, y, layer.r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "text": {
        ctx.font = `${layer.weight ?? 700} ${layer.size}px "Space Grotesk", system-ui, sans-serif`;
        ctx.textAlign = layer.align ?? "center";
        ctx.textBaseline = "middle";
        ctx.fillText(layer.text, layer.x, layer.y);
        break;
      }
      case "wave": {
        ctx.beginPath();
        for (let x = 0; x <= DESIGN_W; x += 2) {
          const y =
            layer.y + Math.sin(((x / DESIGN_W) * layer.frequency + layer.phase) * Math.PI * 2) * layer.amplitude;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineWidth = layer.width;
        ctx.stroke();
        break;
      }
      case "ripple": {
        ctx.lineWidth = layer.width;
        for (let i = 0; i < layer.count; i++) {
          const r = (i + (layer.phase % 1)) * layer.spacing;
          if (r <= 0) continue;
          // Fade each ring as it spreads, so they melt into the background.
          ctx.globalAlpha = Math.max(0, 1 - (i + (layer.phase % 1)) / layer.count);
          ctx.beginPath();
          ctx.arc(layer.x, layer.y, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        break;
      }
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
}

/** Read the drawn scene back as per-cell brightness for each tone. */
export function readLevels(ctx: CanvasRenderingContext2D, cols: number, rows: number, background = 0) {
  const data = ctx.getImageData(0, 0, cols, rows).data;
  const fg = new Float32Array(cols * rows);
  const accent = new Float32Array(cols * rows);
  for (let i = 0; i < fg.length; i++) {
    fg[i] = Math.max(background, data[i * 4] / 255);
    accent[i] = data[i * 4 + 1] / 255;
  }
  return { fg, accent };
}

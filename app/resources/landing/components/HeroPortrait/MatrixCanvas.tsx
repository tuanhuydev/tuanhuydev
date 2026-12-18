"use client";

import styles from "./heroPortrait.module.css";
import {
  GLYPH_COUNT,
  Grid,
  buildAtlas,
  clearDelays,
  glyphIndex,
  gridFor,
  hasContrast,
  hash2,
  introDelays,
  loadSampleImage,
  normalize,
  sampleRaw,
} from "./matrixEngine";
import { useEffect, useRef } from "react";

// Load sequence: cells sweep in over the photo → brief hold → cells clear
// in random order back to the photo. The photo is the resting state.
const INTRO_MS = 1200;
const HOLD_MS = 450;
const CLEAR_MS = 1100;
const TOTAL_MS = INTRO_MS + HOLD_MS + CLEAR_MS;

/**
 * Decorative glyph-matrix animation played once over the hero photo on load.
 * When it finishes (or if anything fails) the plain photo remains and the
 * canvas is released. Skipped entirely for reduced-motion users.
 */
export default function MatrixCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = canvas?.parentElement;
    const img = frame?.querySelector("img");
    const ctx = canvas?.getContext("2d");
    if (!canvas || !frame || !img || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let disposed = false;
    let raf = 0;
    let visible = true;
    let ready = false;

    let sample: HTMLImageElement | null = null;
    let grid: Grid = { cols: 1, rows: 1, cell: 8 };
    let lum: Float32Array = new Float32Array(1);
    let inDelay: Float32Array = new Float32Array(1);
    let outDelay: Float32Array = new Float32Array(1);
    let atlas: HTMLCanvasElement | null = null;
    let bg = "#172733";
    let dpr = 1;
    let offX = 0;
    let offY = 0;
    let seqStart = 0;
    let frameNo = 0;

    const rebuildAtlas = () => {
      const cs = getComputedStyle(frame);
      const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
      bg = v("--matrix-bg", "#172733");
      atlas = buildAtlas(grid.cell, dpr, v("--matrix-fg", "#b9d3e0"), v("--matrix-dim", "rgba(185,211,224,0.16)"));
    };

    /** Returns false when the frame has no size or the sample has no detail. */
    const layout = () => {
      if (!sample) return false;
      const rect = frame.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return false;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      grid = gridFor(rect.width, rect.height);
      offX = (rect.width - grid.cols * grid.cell) / 2;
      offY = (rect.height - grid.rows * grid.cell) / 2;
      const raw = sampleRaw(sample, grid);
      if (!hasContrast(raw)) return false;
      lum = normalize(raw, 1.5);
      inDelay = introDelays(grid.cols, grid.rows);
      outDelay = clearDelays(grid.cols, grid.rows);
      rebuildAtlas();
      return true;
    };

    const setPhoto = (opacity: number) => frame.style.setProperty("--photo-o", opacity.toFixed(3));

    const ro = new ResizeObserver(() => {
      if (ready && !layout()) finish();
    });
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) kick();
    });
    // Theme toggles a class on <html>; re-tint mid-animation.
    const mo = new MutationObserver(() => {
      if (ready) rebuildAtlas();
    });
    const onVisibility = () => {
      if (!document.hidden) kick();
    };

    /** Stop for good: plain photo, canvas memory released. */
    const finish = () => {
      ready = false;
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      frame.style.removeProperty("--photo-o");
      delete frame.dataset.matrix;
      canvas.width = 0;
      canvas.height = 0;
      atlas = null;
      sample = null;
    };

    const draw = (now: number) => {
      if (!atlas) return;
      frameNo++;
      const el = now - seqStart;
      // Phases: 0 = sweep in, 1 = hold, 2 = random clear.
      const phase = el < INTRO_MS ? 0 : el < INTRO_MS + HOLD_MS ? 1 : 2;
      const tIn = Math.min(1, el / INTRO_MS);
      const tOut = phase === 2 ? (el - INTRO_MS - HOLD_MS) / CLEAR_MS : 0;

      // Photo fades out under the sweep; it is fully back (under the cell
      // backgrounds) once clearing starts, so each cleared cell shows photo.
      setPhoto(phase === 0 ? 1 - tIn * tIn : phase === 1 ? 0 : 1);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = bg;
      if (phase === 1) ctx.fillRect(0, 0, canvas.width, canvas.height);

      const { cols, rows, cell } = grid;
      const px = Math.round(cell * dpr);
      const scramble = frameNo >> 2;

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          let g = glyphIndex(lum[i]);
          let alpha = 1;
          let withBg = false;

          if (phase === 0) {
            const local = (tIn - inDelay[i] * 0.8) / 0.2;
            if (local <= 0) continue;
            if (local < 1) {
              g = Math.floor(hash2(i, scramble) * GLYPH_COUNT);
              alpha = local;
            }
          } else if (phase === 2) {
            const local = (tOut - outDelay[i] * 0.8) / 0.2;
            if (local >= 1) continue; // cleared → photo shows
            withBg = true;
            if (local > 0) {
              g = Math.floor(hash2(i, scramble) * GLYPH_COUNT);
              alpha = 1 - local;
            }
          }

          const dx = Math.round((offX + x * cell) * dpr);
          const dy = Math.round((offY + y * cell) * dpr);
          ctx.globalAlpha = alpha;
          if (withBg) ctx.fillRect(dx, dy, px, px);
          ctx.drawImage(atlas, g * px, 0, px, px, dx, dy, px, px);
        }
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      raf = 0;
      if (disposed || !ready) return;
      // Hidden or off-screen past the end → skip straight to the photo.
      if (now - seqStart >= TOTAL_MS) return finish();
      if (!visible || document.hidden) return;
      draw(now);
      raf = requestAnimationFrame(tick);
    };

    function kick() {
      if (!raf && ready && !disposed) raf = requestAnimationFrame(tick);
    }

    const start = async () => {
      try {
        if (!img.complete || !img.naturalWidth) {
          await new Promise<void>((resolve, reject) => {
            img.addEventListener("load", () => resolve(), { once: true });
            img.addEventListener("error", () => reject(new Error("image failed")), { once: true });
          });
        }
        sample = await loadSampleImage(img.currentSrc || img.src);
      } catch {
        return; // keep the plain photo
      }
      if (disposed || !layout()) return; // no size or blank sample → plain photo

      ready = true;
      setPhoto(1);
      frame.dataset.matrix = "on";
      seqStart = performance.now();
      document.addEventListener("visibilitychange", onVisibility);
      ro.observe(frame);
      io.observe(frame);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      kick();
    };
    void start();

    return () => {
      disposed = true;
      finish();
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />;
}

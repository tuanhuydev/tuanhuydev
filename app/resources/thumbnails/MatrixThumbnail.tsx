"use client";

import {
  GLYPH_COUNT,
  type Grid,
  buildAtlas,
  glyphIndex,
  gridFor,
  hash2,
  introDelays,
} from "../landing/components/HeroPortrait/matrixEngine";
import { drawScene, readLevels } from "./render";
import type { ThumbnailSpec } from "./types";
import styles from "./thumbnail.module.css";
import { useEffect, useRef } from "react";

const FRAME_MS = 1000 / 30;
const INTRO_MS = 700;
/** Accent wins a cell only when it is at least this bright, so its anti-aliased edges stay in the matrix colour. */
const ACCENT_MIN = 0.12;

export interface MatrixThumbnailProps {
  spec: ThumbnailSpec;
  className?: string;
}

/**
 * A post or series thumbnail: the spec's scene drawn as the hero's glyph matrix, looping while on screen.
 * Decorative (the card around it carries the title), so it is hidden from assistive tech. Before the
 * script runs, and with motion reduced, the frame shows the matrix background and then one still frame.
 */
export default function MatrixThumbnail({ spec, className }: MatrixThumbnailProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const frame = frameRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const scene = document.createElement("canvas");
    const sceneCtx = scene.getContext("2d", { willReadFrequently: true });
    if (!frame || !canvas || !ctx || !sceneCtx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let grid: Grid = { cols: 1, rows: 1, cell: 8 };
    let dpr = 1;
    let offX = 0;
    let offY = 0;
    let bg = "#172733";
    let fgAtlas: HTMLCanvasElement | null = null;
    let accentAtlas: HTMLCanvasElement | null = null;
    let inDelay: Float32Array = new Float32Array(1);
    let prevGlyph = new Int8Array(1);
    let raf = 0;
    let last = 0;
    let visible = false;
    let introStart = -1;
    const loopStart = performance.now() - hash2(spec.layers.length, spec.duration) * spec.duration * 1000;

    const buildAtlases = () => {
      const cs = getComputedStyle(frame);
      const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
      bg = v("--matrix-bg", "#172733");
      const dim = v("--matrix-dim", "rgba(185,211,224,0.16)");
      fgAtlas = buildAtlas(grid.cell, dpr, v("--matrix-fg", "#b9d3e0"), dim);
      accentAtlas = buildAtlas(grid.cell, dpr, v("--matrix-accent", "#e8b27f"), dim);
    };

    const layout = () => {
      const rect = frame.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return false;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      grid = gridFor(rect.width, rect.height);
      scene.width = grid.cols;
      scene.height = grid.rows;
      offX = (rect.width - grid.cols * grid.cell) / 2;
      offY = (rect.height - grid.rows * grid.cell) / 2;
      inDelay = introDelays(grid.cols, grid.rows);
      prevGlyph = new Int8Array(grid.cols * grid.rows).fill(-1);
      buildAtlases();
      return true;
    };

    const draw = (now: number) => {
      if (!fgAtlas || !accentAtlas) return;
      const t = reduced ? spec.poster ?? 0.5 : ((((now - loopStart) / 1000 / spec.duration) % 1) + 1) % 1;
      const intro = reduced || introStart < 0 ? 1 : Math.min(1, (now - introStart) / INTRO_MS);
      const { cols, rows, cell } = grid;
      drawScene(sceneCtx, spec, t, cols, rows);
      const { fg, accent } = readLevels(sceneCtx, cols, rows, spec.background ?? 0);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const px = Math.round(cell * dpr);
      const scramble = Math.floor(now / 90);

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          let alpha = 1;
          let scrambled = false;
          if (intro < 1) {
            const local = (intro - inDelay[i] * 0.75) / 0.25;
            if (local <= 0) continue;
            if (local < 1) {
              alpha = local;
              scrambled = true;
            }
          }
          const useAccent = accent[i] >= ACCENT_MIN && accent[i] >= fg[i];
          let g = glyphIndex(useAccent ? accent[i] : fg[i]);
          // A cell that just changed shows one random glyph first: the matrix "flicker".
          if (!reduced && prevGlyph[i] !== -1 && prevGlyph[i] !== g) scrambled = true;
          prevGlyph[i] = g;
          if (scrambled && g > 0) g = 1 + Math.floor(hash2(i, scramble) * (GLYPH_COUNT - 1));

          ctx.globalAlpha = alpha;
          ctx.drawImage(
            useAccent ? accentAtlas : fgAtlas,
            g * px,
            0,
            px,
            px,
            Math.round((offX + x * cell) * dpr),
            Math.round((offY + y * cell) * dpr),
            px,
            px,
          );
        }
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      if (now - last >= FRAME_MS) {
        last = now;
        draw(now);
      }
      if (!reduced) raf = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(tick);
    };

    const ro = new ResizeObserver(() => {
      if (!layout()) return;
      last = 0;
      kick();
      if (reduced) draw(performance.now());
    });
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && introStart < 0) introStart = performance.now();
      if (visible) kick();
    });
    // The theme toggles a class on <html>; re-tint.
    const mo = new MutationObserver(() => {
      buildAtlases();
      draw(performance.now());
    });
    const onVisibility = () => kick();

    ro.observe(frame);
    io.observe(frame);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [spec]);

  return (
    <div ref={frameRef} className={`${styles.frame} ${className ?? ""}`} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}

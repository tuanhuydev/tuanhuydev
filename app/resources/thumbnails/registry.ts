import review2026 from "./posts/2026-review";
import aiAdoptionPost from "./posts/ai-adoption-how-ai-change-my-dev-life";
import codeReview from "./posts/how-do-i-conduct-a-code-review-wt6z2s";
import incident from "./posts/how-do-i-deal-with-incident-during-release";
import powerBi from "./posts/how-to-integrate-microsoft-power-bi-with-reactjs";
import seniorEngineer from "./posts/i-become-senior-engineer";
import mermaid from "./posts/integrate-mermaidjs-with-reactjs";
import microFrontend from "./posts/micro-frontend-application-in-reactjs";
import blogWebsite from "./posts/why-should-you-make-a-blog-website-as-software-engineer";
import aiAdoptionSeries from "./series/ai-adoption";
import type { Point, ThumbnailSpec } from "./types";

/** Hand-made thumbnails, by post slug. A post without one gets a generated thumbnail. */
const postThumbnails: Record<string, ThumbnailSpec> = {
  "2026-review": review2026,
  "ai-adoption-how-ai-change-my-dev-life": aiAdoptionPost,
  "i-become-senior-engineer": seniorEngineer,
  "integrate-mermaidjs-with-reactjs": mermaid,
  "how-to-integrate-microsoft-power-bi-with-reactjs": powerBi,
  "micro-frontend-application-in-reactjs": microFrontend,
  "why-should-you-make-a-blog-website-as-software-engineer": blogWebsite,
  "how-do-i-deal-with-incident-during-release": incident,
  "how-do-i-conduct-a-code-review-wt6z2s": codeReview,
};

/** Hand-made thumbnails, by series slug. */
const seriesThumbnails: Record<string, ThumbnailSpec> = {
  "ai-adoption": aiAdoptionSeries,
};

export function postThumbnail(slug: string, title: string): ThumbnailSpec {
  return postThumbnails[slug] ?? generatedThumbnail(slug, title);
}

export function seriesThumbnail(slug: string, name: string): ThumbnailSpec {
  return seriesThumbnails[slug] ?? generatedThumbnail(`series:${slug}`, name);
}

/* ── Generated fallback ── */

/** Deterministic 0–1 numbers from a string, so a slug always gets the same picture. */
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "how",
  "to",
  "do",
  "i",
  "with",
  "in",
  "of",
  "for",
  "and",
  "my",
  "you",
  "as",
]);

/**
 * The first letter of the title's first meaningful word, e.g. "Micro frontend…" → "M". One letter, because
 * two can spell something unintended.
 */
export function initials(title: string): string {
  const word = title.split(/[^\p{L}\p{N}]+/u).find((part) => part && !STOP_WORDS.has(part.toLowerCase()));
  return (word?.[0] ?? "·").toUpperCase();
}

/**
 * A thumbnail made from the slug: the title's initial over a wave and a ripple whose placement comes from
 * the slug. It stands in until a hand-made or builder-made thumbnail exists.
 */
export function generatedThumbnail(seed: string, title: string): ThumbnailSpec {
  const rand = seeded(seed);
  const rippleAt: Point = [20 + rand() * 120, 15 + rand() * 60];
  const waveY = 20 + rand() * 50;
  return {
    version: 1,
    duration: 4 + rand() * 3,
    layers: [
      { kind: "sparkle", density: 0.02 + rand() * 0.02, level: 0.35, seed: Math.floor(rand() * 1000) },
      {
        kind: "wave",
        y: waveY,
        amplitude: 6 + rand() * 10,
        frequency: 1 + rand() * 1.5,
        phase: 0,
        width: 1.6,
        level: 0.5,
        motion: [
          {
            prop: "phase",
            keys: [
              [0, 0],
              [1, 1],
            ],
            ease: "linear",
          },
        ],
      },
      {
        kind: "ripple",
        tone: "accent",
        x: rippleAt[0],
        y: rippleAt[1],
        spacing: 10,
        count: 4,
        width: 1.4,
        phase: 0,
        level: 0.8,
        motion: [
          {
            prop: "phase",
            keys: [
              [0, 0],
              [1, 1],
            ],
            ease: "linear",
          },
        ],
      },
      { kind: "text", text: initials(title), x: 80, y: 47, size: 44, weight: 700 },
    ],
  };
}

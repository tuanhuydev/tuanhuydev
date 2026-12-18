import type { ThumbnailSpec } from "../types";

/** The scene this post's slug generated, frozen, with the year in place of the single initial. */
const thumbnail: ThumbnailSpec = {
  version: 1,
  duration: 5.57,
  layers: [
    { kind: "sparkle", density: 0.03, level: 0.35, seed: 971 },
    {
      kind: "wave",
      y: 38.17,
      amplitude: 13.68,
      frequency: 1.63,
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
      x: 100.64,
      y: 40.51,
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
    { kind: "text", text: "2026", x: 80, y: 47, size: 44, weight: 700 },
  ],
};

export default thumbnail;

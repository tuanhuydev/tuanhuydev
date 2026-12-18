import type { ThumbnailSpec } from "../types";

const tiles: [number, number][] = [
  [22, 30],
  [64, 30],
  [106, 30],
  [22, 54],
  [64, 54],
  [106, 54],
];

/** An app shell made of independent tiles; each one takes its turn to load. */
const thumbnail: ThumbnailSpec = {
  version: 1,
  duration: 4.8,
  poster: 0.3,
  layers: [
    // Shell and header
    { kind: "rect", x: 14, y: 8, w: 132, h: 74, radius: 6, stroke: 2.4, level: 0.75 },
    { kind: "rect", x: 14, y: 8, w: 132, h: 14, radius: 6, level: 0.45 },
    { kind: "circle", x: 24, y: 15, r: 2.4 },
    { kind: "rect", x: 104, y: 13, w: 34, h: 4, radius: 2, level: 0.7 },
    // Tiles
    ...tiles.map(([x, y]) => ({ kind: "rect" as const, x, y, w: 32, h: 18, radius: 3, level: 0.32 })),
    // The tile that is loading
    ...tiles.map(([x, y], i) => {
      // Spaced so the last tile has faded out before the loop restarts.
      const at = i * 0.13;
      return {
        kind: "rect" as const,
        tone: "accent" as const,
        x,
        y,
        w: 32,
        h: 18,
        radius: 3,
        level: 0,
        motion: [
          {
            prop: "level",
            keys: [
              [at, 0],
              [at + 0.04, 1],
              [at + 0.14, 1],
              [at + 0.2, 0],
            ] as [number, number][],
          },
        ],
      };
    }),
  ],
};

export default thumbnail;

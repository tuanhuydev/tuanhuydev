import type { Key, Point, ThumbnailSpec } from "../types";

const ecg: Point[] = [
  [0, 52],
  [36, 52],
  [44, 52],
  [50, 44],
  [56, 52],
  [66, 52],
  [72, 20],
  [79, 80],
  [85, 52],
  [100, 52],
  [107, 45],
  [114, 52],
  [160, 52],
];
const sweep: Key[] = [
  [0, 0],
  [0.75, 1],
  [1, 1],
];

/** A heartbeat trace sweeps across; the alert fires on the spike. */
const thumbnail: ThumbnailSpec = {
  version: 1,
  duration: 4,
  poster: 0.6,
  layers: [
    // Monitor grid
    ...[20, 36, 52, 68].map((y) => ({
      kind: "path" as const,
      points: [
        [0, y],
        [160, y],
      ] as Point[],
      width: 0.8,
      level: 0.15,
    })),
    {
      kind: "path",
      points: ecg,
      width: 2.6,
      progress: 0,
      level: 0.85,
      motion: [{ prop: "progress", keys: sweep, ease: "linear" }],
    },
    {
      kind: "travel",
      tone: "accent",
      points: ecg,
      at: 0,
      r: 3.4,
      motion: [{ prop: "at", keys: sweep, ease: "linear" }],
    },
    {
      kind: "ripple",
      tone: "accent",
      x: 74,
      y: 22,
      spacing: 8,
      count: 3,
      width: 1.6,
      phase: 0,
      level: 0,
      motion: [
        {
          prop: "level",
          keys: [
            [0.32, 0],
            [0.36, 1],
            [0.7, 0],
          ],
        },
        {
          prop: "phase",
          keys: [
            [0.32, 0],
            [0.7, 1],
          ],
          ease: "linear",
        },
      ],
    },
    // Alert triangle
    {
      kind: "path",
      tone: "accent",
      points: [
        [138, 10],
        [150, 30],
        [126, 30],
      ],
      closed: true,
      width: 2.4,
      motion: [
        {
          prop: "level",
          keys: [
            [0, 0.3],
            [0.35, 0.3],
            [0.38, 1],
            [0.5, 0.3],
            [0.56, 1],
            [0.7, 0.3],
          ],
          ease: "step",
        },
      ],
    },
    { kind: "rect", tone: "accent", x: 137, y: 16, w: 2, h: 7, level: 0.9 },
    { kind: "circle", tone: "accent", x: 138, y: 26, r: 1.2, level: 0.9 },
  ],
};

export default thumbnail;

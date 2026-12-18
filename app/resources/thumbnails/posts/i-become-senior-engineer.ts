import type { ThumbnailSpec } from "../types";

/** A dot climbs a staircase; the top step lights up when it arrives. */
const thumbnail: ThumbnailSpec = {
  version: 1,
  duration: 5,
  poster: 0.8,
  layers: [
    { kind: "sparkle", density: 0.015, level: 0.3 },
    {
      kind: "path",
      points: [
        [16, 80],
        [16, 68],
        [46, 68],
        [46, 54],
        [76, 54],
        [76, 40],
        [106, 40],
        [106, 26],
        [144, 26],
      ],
      width: 3.2,
      level: 0.85,
    },
    // Faint fill under the steps
    {
      kind: "path",
      points: [
        [16, 82],
        [16, 70],
        [46, 70],
        [46, 56],
        [76, 56],
        [76, 42],
        [106, 42],
        [106, 28],
        [144, 28],
        [144, 82],
      ],
      width: 0,
      fill: true,
      closed: true,
      level: 0.22,
    },
    {
      kind: "ripple",
      tone: "accent",
      x: 128,
      y: 14,
      spacing: 9,
      count: 3,
      width: 1.6,
      phase: 0,
      level: 0,
      motion: [
        {
          prop: "level",
          keys: [
            [0.68, 0],
            [0.74, 1],
            [0.95, 1],
            [1, 0],
          ],
        },
        {
          prop: "phase",
          keys: [
            [0.68, 0],
            [1, 1],
          ],
          ease: "linear",
        },
      ],
    },
    {
      kind: "travel",
      tone: "accent",
      points: [
        [24, 62],
        [40, 62],
        [52, 48],
        [70, 48],
        [82, 34],
        [100, 34],
        [112, 20],
        [128, 20],
      ],
      at: 0,
      r: 4.5,
      motion: [
        {
          prop: "at",
          keys: [
            [0.05, 0],
            [0.7, 1],
          ],
        },
      ],
    },
  ],
};

export default thumbnail;

import type { ThumbnailSpec } from "../types";

// [indent x, width]
const lines: [number, number][] = [
  [26, 48],
  [26, 70],
  [34, 40],
  [34, 62],
  [42, 30],
  [34, 50],
  [26, 22],
];

/** Code under review: a highlight scans line by line, then a check mark signs it off. */
const thumbnail: ThumbnailSpec = {
  version: 1,
  duration: 5,
  poster: 0.92,
  layers: [
    // Gutter
    {
      kind: "path",
      points: [
        [18, 8],
        [18, 82],
      ],
      width: 1.4,
      level: 0.35,
    },
    ...lines.map((_, i) => ({ kind: "rect" as const, x: 10, y: 12 + i * 10, w: 4, h: 4, radius: 1, level: 0.3 })),
    // Scan highlight
    {
      kind: "rect",
      x: 20,
      y: 9,
      w: 104,
      h: 10,
      radius: 2,
      level: 0.28,
      motion: [
        {
          prop: "y",
          keys: [
            [0, 9],
            [0.6, 69],
          ],
          ease: "linear",
        },
        {
          prop: "level",
          keys: [
            [0, 0.28],
            [0.6, 0.28],
            [0.66, 0],
          ],
        },
      ],
    },
    // Code
    ...lines.map(([x, w], i) => ({
      kind: "rect" as const,
      x,
      y: 12 + i * 10,
      w,
      h: 4,
      radius: 1,
      level: 0.65,
    })),
    // A comment on line 4
    {
      kind: "rect",
      tone: "accent",
      x: 100,
      y: 40,
      w: 10,
      h: 6,
      radius: 2,
      level: 0,
      motion: [
        {
          prop: "level",
          keys: [
            [0.3, 0],
            [0.34, 1],
            [0.95, 1],
            [1, 0],
          ],
        },
      ],
    },
    // Approve
    {
      kind: "path",
      tone: "accent",
      points: [
        [118, 50],
        [128, 62],
        [148, 34],
      ],
      width: 4,
      progress: 0,
      motion: [
        {
          prop: "progress",
          keys: [
            [0.68, 0],
            [0.82, 1],
            [0.97, 1],
            [1, 0],
          ],
        },
      ],
    },
  ],
};

export default thumbnail;

import type { ThumbnailSpec } from "../types";

/** A flowchart: a token runs through the boxes and each one lights as it passes. */
const thumbnail: ThumbnailSpec = {
  version: 1,
  duration: 4.5,
  layers: [
    // Connectors
    ...(
      [
        [
          [46, 45],
          [55, 45],
          [55, 25],
          [64, 25],
        ],
        [
          [46, 45],
          [55, 45],
          [55, 65],
          [64, 65],
        ],
        [
          [96, 25],
          [105, 25],
          [105, 45],
          [114, 45],
        ],
        [
          [96, 65],
          [105, 65],
          [105, 45],
          [114, 45],
        ],
      ] as [number, number][][]
    ).map((points) => ({ kind: "path" as const, points, width: 2, level: 0.5 })),
    // Boxes
    { kind: "rect", x: 14, y: 33, w: 32, h: 24, radius: 4, stroke: 2.6 },
    { kind: "rect", x: 64, y: 14, w: 32, h: 22, radius: 4, stroke: 2.6 },
    { kind: "rect", x: 64, y: 54, w: 32, h: 22, radius: 4, stroke: 2.6 },
    { kind: "rect", x: 114, y: 33, w: 32, h: 24, radius: 12, stroke: 2.6 },
    // Box highlights, in the order the tokens reach them
    ...(
      [
        [18, 37, 24, 16, 0.0],
        [68, 18, 24, 14, 0.22],
        [118, 37, 24, 16, 0.45],
        [68, 58, 24, 14, 0.7],
      ] as number[][]
    ).map(([x, y, w, h, at]) => ({
      kind: "rect" as const,
      tone: "accent" as const,
      x,
      y,
      w,
      h,
      radius: 2,
      level: 0,
      motion: [
        {
          prop: "level",
          keys: [
            [at, 0],
            [at + 0.04, 0.9],
            [at + 0.2, 0.9],
            [at + 0.26, 0],
          ] as [number, number][],
        },
      ],
    })),
    {
      kind: "travel",
      tone: "accent",
      points: [
        [46, 45],
        [55, 45],
        [55, 25],
        [64, 25],
      ],
      at: 0,
      r: 3,
      motion: [
        {
          prop: "at",
          keys: [
            [0.04, 0],
            [0.2, 1],
          ],
        },
      ],
    },
    {
      kind: "travel",
      tone: "accent",
      points: [
        [96, 25],
        [105, 25],
        [105, 45],
        [114, 45],
      ],
      at: 0,
      r: 3,
      motion: [
        {
          prop: "at",
          keys: [
            [0.27, 0],
            [0.43, 1],
          ],
        },
      ],
    },
    {
      kind: "travel",
      tone: "accent",
      points: [
        [46, 45],
        [55, 45],
        [55, 65],
        [64, 65],
      ],
      at: 0,
      r: 3,
      motion: [
        {
          prop: "at",
          keys: [
            [0.52, 0],
            [0.68, 1],
          ],
        },
      ],
    },
  ],
};

export default thumbnail;

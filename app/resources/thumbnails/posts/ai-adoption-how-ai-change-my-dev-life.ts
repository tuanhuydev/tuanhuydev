import type { ThumbnailSpec } from "../types";

/** A small neural network: signals hop from layer to layer. */
const thumbnail: ThumbnailSpec = {
  version: 1,
  duration: 4,
  layers: [
    { kind: "sparkle", density: 0.02, level: 0.35 },
    // Edges
    ...(
      [
        [
          [40, 25],
          [80, 18],
        ],
        [
          [40, 25],
          [80, 36],
        ],
        [
          [40, 45],
          [80, 36],
        ],
        [
          [40, 45],
          [80, 54],
        ],
        [
          [40, 65],
          [80, 54],
        ],
        [
          [40, 65],
          [80, 72],
        ],
        [
          [80, 18],
          [120, 35],
        ],
        [
          [80, 36],
          [120, 35],
        ],
        [
          [80, 36],
          [120, 55],
        ],
        [
          [80, 54],
          [120, 55],
        ],
        [
          [80, 72],
          [120, 55],
        ],
      ] as [number, number][][]
    ).map((points) => ({ kind: "path" as const, points, width: 1.6, level: 0.4 })),
    // Signals
    {
      kind: "travel",
      tone: "accent",
      points: [
        [40, 25],
        [80, 36],
        [120, 55],
      ],
      at: 0,
      r: 3.2,
      motion: [
        {
          prop: "at",
          keys: [
            [0, 0],
            [0.45, 1],
          ],
        },
      ],
    },
    {
      kind: "travel",
      tone: "accent",
      points: [
        [40, 65],
        [80, 54],
        [120, 35],
      ],
      at: 0,
      r: 3.2,
      motion: [
        {
          prop: "at",
          keys: [
            [0.3, 0],
            [0.75, 1],
          ],
        },
      ],
    },
    {
      kind: "travel",
      tone: "accent",
      points: [
        [40, 45],
        [80, 18],
        [120, 35],
      ],
      at: 0,
      r: 3.2,
      motion: [
        {
          prop: "at",
          keys: [
            [0.55, 0],
            [1, 1],
          ],
        },
      ],
    },
    // Nodes
    ...(
      [
        [40, 25],
        [40, 45],
        [40, 65],
        [80, 18],
        [80, 36],
        [80, 54],
        [80, 72],
        [120, 35],
        [120, 55],
      ] as [number, number][]
    ).map(([x, y], i) => ({
      kind: "circle" as const,
      x,
      y,
      r: 5.5,
      motion: [
        {
          prop: "level",
          keys: [
            [0, 0.65],
            [((i % 4) + 1) / 5, 1],
            [1, 0.65],
          ] as [number, number][],
        },
      ],
    })),
  ],
};

export default thumbnail;

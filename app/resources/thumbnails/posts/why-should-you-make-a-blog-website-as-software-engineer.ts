import type { Key, ThumbnailSpec } from "../types";

const TITLE_X = 30;
const titleWidth: Key[] = [
  [0, 0],
  [0.25, 64],
  [0.9, 64],
  [1, 0],
];

/** A browser window where a post types itself out. */
const thumbnail: ThumbnailSpec = {
  version: 1,
  duration: 5,
  poster: 0.75,
  layers: [
    { kind: "rect", x: 18, y: 8, w: 124, h: 74, radius: 5, stroke: 2.4, level: 0.8 },
    {
      kind: "path",
      points: [
        [18, 20],
        [142, 20],
      ],
      width: 1.6,
      level: 0.6,
    },
    { kind: "circle", x: 26, y: 14, r: 2.2, level: 0.8 },
    { kind: "circle", x: 33, y: 14, r: 2.2, level: 0.6 },
    { kind: "circle", x: 40, y: 14, r: 2.2, level: 0.4 },
    // Title
    {
      kind: "rect",
      tone: "accent",
      x: TITLE_X,
      y: 30,
      w: 0,
      h: 8,
      radius: 1.5,
      motion: [{ prop: "w", keys: titleWidth, ease: "linear" }],
    },
    // Body lines, typed one after another
    ...(
      [
        [46, 96, 0.28, 0.45],
        [56, 84, 0.45, 0.62],
        [66, 58, 0.62, 0.78],
      ] as number[][]
    ).map(([y, w, start, end]) => ({
      kind: "rect" as const,
      x: TITLE_X,
      y,
      w: 0,
      h: 4,
      radius: 1,
      level: 0.6,
      motion: [
        {
          prop: "w",
          keys: [
            [start, 0],
            [end, w],
            [0.9, w],
            [1, 0],
          ] as Key[],
          ease: "linear" as const,
        },
      ],
    })),
    // Cursor
    {
      kind: "rect",
      tone: "accent",
      x: TITLE_X + 2,
      y: 29,
      w: 2.5,
      h: 10,
      motion: [
        { prop: "dx", keys: titleWidth, ease: "linear" },
        {
          prop: "level",
          keys: [
            [0, 1],
            [0.3, 1],
            [0.38, 0],
            [0.46, 1],
            [0.54, 0],
            [0.62, 1],
            [0.7, 0],
            [0.78, 1],
          ],
          ease: "step",
        },
      ],
    },
  ],
};

export default thumbnail;

import type { Key, ThumbnailSpec } from "../types";

const BASE = 78;
// [x, low height, high height, tone]
const bars: [number, number, number, "fg" | "accent"][] = [
  [22, 18, 34, "fg"],
  [46, 30, 22, "fg"],
  [70, 26, 48, "fg"],
  [94, 40, 30, "fg"],
  [118, 36, 60, "accent"],
];

/** A live bar chart, with the last bar as the highlight. */
const thumbnail: ThumbnailSpec = {
  version: 1,
  duration: 4,
  layers: [
    { kind: "sparkle", density: 0.012, level: 0.25 },
    // Grid lines
    ...[30, 46, 62].map((y) => ({
      kind: "path" as const,
      points: [
        [14, y],
        [146, y],
      ] as [number, number][],
      width: 0.8,
      level: 0.22,
    })),
    ...bars.map(([x, lo, hi, tone], i) => {
      const shift = i * 0.08;
      const heights: Key[] = [
        [0, lo],
        [0.4 + shift / 2, hi],
        [0.8 + shift / 4, lo],
        [1, lo],
      ];
      return {
        kind: "rect" as const,
        tone,
        x,
        y: BASE - lo,
        w: 18,
        h: lo,
        radius: 1.5,
        level: tone === "accent" ? 1 : 0.8,
        motion: [
          { prop: "h", keys: heights },
          { prop: "y", keys: heights.map(([t, h]) => [t, BASE - h] as Key) },
        ],
      };
    }),
    {
      kind: "path",
      points: [
        [14, 80],
        [146, 80],
      ],
      width: 2,
      level: 0.7,
    },
  ],
};

export default thumbnail;

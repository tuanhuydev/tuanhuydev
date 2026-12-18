import type { ThumbnailSpec } from "../types";

const CENTER: [number, number] = [80, 45];

/** "AI" at the centre with two bodies in orbit. */
const thumbnail: ThumbnailSpec = {
  version: 1,
  duration: 6,
  background: 0,
  layers: [
    { kind: "sparkle", density: 0.03, level: 0.4 },
    { kind: "circle", x: 80, y: 45, r: 36, stroke: 1.4, level: 0.35 },
    { kind: "circle", x: 80, y: 45, r: 24, stroke: 1.2, level: 0.25 },
    { kind: "text", text: "AI", x: 80, y: 47, size: 30, weight: 700, level: 1 },
    {
      kind: "circle",
      tone: "accent",
      x: 116,
      y: 45,
      r: 4.5,
      origin: CENTER,
      motion: [
        {
          prop: "rotate",
          keys: [
            [0, 0],
            [1, 1],
          ],
          ease: "linear",
        },
      ],
    },
    {
      kind: "circle",
      tone: "accent",
      x: 56,
      y: 45,
      r: 3,
      origin: CENTER,
      motion: [
        {
          prop: "rotate",
          keys: [
            [0, 0],
            [1, -2],
          ],
          ease: "linear",
        },
      ],
    },
  ],
};

export default thumbnail;

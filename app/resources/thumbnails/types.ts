/**
 * Thumbnail-as-code: a post or series thumbnail is a small animated scene, written as plain data.
 *
 * The scene is drawn in a 160×90 design box (16:9), then turned into the hero's glyph matrix: every cell
 * shows a glyph whose weight follows how bright the scene is there. It is data, not code, so a builder can
 * write it later and it can move into the database unchanged.
 */

/** Width and height of the design box every coordinate is in. */
export const DESIGN_W = 160;
export const DESIGN_H = 90;

/** `fg` draws in the matrix colour, `accent` in the highlight colour. */
export type Tone = "fg" | "accent";

export type Point = [x: number, y: number];

/** A keyframe: [time in the loop 0–1, value]. */
export type Key = [t: number, value: number];

export type Ease = "linear" | "inOut" | "out" | "step";

/**
 * Animates one numeric property over the loop. Between keys the value is interpolated with `ease`; before
 * the first key and after the last it holds.
 */
export interface Motion {
  prop: string;
  keys: Key[];
  ease?: Ease;
}

interface LayerBase {
  tone?: Tone;
  /** Brightness 0–1. Default 1. */
  level?: number;
  /** Rotation in turns about `origin`. */
  rotate?: number;
  scale?: number;
  /** Offset in design units, handy to animate. */
  dx?: number;
  dy?: number;
  /** Pivot for rotate and scale. Default: the box centre. */
  origin?: Point;
  motion?: Motion[];
}

export interface CircleLayer extends LayerBase {
  kind: "circle";
  x: number;
  y: number;
  r: number;
  /** Outline width; filled when omitted. */
  stroke?: number;
}

export interface RectLayer extends LayerBase {
  kind: "rect";
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
  stroke?: number;
}

/** An open or closed polyline. `progress` (0–1) draws only the first part, for lines that draw themselves. */
export interface PathLayer extends LayerBase {
  kind: "path";
  points: Point[];
  width: number;
  closed?: boolean;
  fill?: boolean;
  progress?: number;
}

/** A dot that travels along `points`; `at` (0–1) is how far along. */
export interface TravelLayer extends LayerBase {
  kind: "travel";
  points: Point[];
  at: number;
  r: number;
}

export interface TextLayer extends LayerBase {
  kind: "text";
  text: string;
  x: number;
  y: number;
  size: number;
  weight?: number;
  align?: "left" | "center" | "right";
}

/** A sine wave across the box. `phase` shifts it, in waves. */
export interface WaveLayer extends LayerBase {
  kind: "wave";
  y: number;
  amplitude: number;
  /** Waves across the box. */
  frequency: number;
  phase: number;
  width: number;
}

/** Rings spreading out from a point; `phase` (0–1) moves them out by one spacing. */
export interface RippleLayer extends LayerBase {
  kind: "ripple";
  x: number;
  y: number;
  spacing: number;
  count: number;
  width: number;
  phase: number;
}

/** Sparse twinkling cells over the whole box, for texture. */
export interface SparkleLayer extends LayerBase {
  kind: "sparkle";
  /** Share of cells lit at a time, 0–1. */
  density: number;
  seed?: number;
}

export type Layer =
  | CircleLayer
  | RectLayer
  | PathLayer
  | TravelLayer
  | TextLayer
  | WaveLayer
  | RippleLayer
  | SparkleLayer;

export interface ThumbnailSpec {
  version: 1;
  /** Seconds for one loop. */
  duration: number;
  /** Loop time (0–1) shown when motion is reduced. Default 0.5. */
  poster?: number;
  /** Brightness of empty cells, 0–1. Default 0. */
  background?: number;
  layers: Layer[];
}

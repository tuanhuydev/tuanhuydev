import type { ThumbnailSpec } from "./types";
import { z } from "zod";

/*
 * Runtime checks for the thumbnail field. The API rejects a value that fails them, and the site falls back
 * to the code thumbnail for one that slipped into the database some other way, so a bad value never breaks
 * a page. Keep these in step with types.ts.
 */

const num = z.number().finite();
const point = z.tuple([num, num]);
const key = z.tuple([num.min(0).max(1), num]);

const motion = z.object({
  prop: z.string().min(1),
  keys: z
    .array(key)
    .min(1)
    .refine((keys) => keys.every((k, i) => i === 0 || k[0] >= keys[i - 1][0]), "keyframe times must not go back"),
  ease: z.enum(["linear", "inOut", "out", "step"]).optional(),
});

const base = {
  tone: z.enum(["fg", "accent"]).optional(),
  level: num.optional(),
  rotate: num.optional(),
  scale: num.optional(),
  dx: num.optional(),
  dy: num.optional(),
  origin: point.optional(),
  motion: z.array(motion).optional(),
};

const layer = z.discriminatedUnion("kind", [
  z.object({ ...base, kind: z.literal("circle"), x: num, y: num, r: num, stroke: num.optional() }),
  z.object({
    ...base,
    kind: z.literal("rect"),
    x: num,
    y: num,
    w: num,
    h: num,
    radius: num.optional(),
    stroke: num.optional(),
  }),
  z.object({
    ...base,
    kind: z.literal("path"),
    points: z.array(point).min(2),
    width: num,
    closed: z.boolean().optional(),
    fill: z.boolean().optional(),
    progress: num.optional(),
  }),
  z.object({ ...base, kind: z.literal("travel"), points: z.array(point).min(2), at: num, r: num }),
  z.object({
    ...base,
    kind: z.literal("text"),
    text: z.string().max(40),
    x: num,
    y: num,
    size: num,
    weight: num.optional(),
    align: z.enum(["left", "center", "right"]).optional(),
  }),
  z.object({
    ...base,
    kind: z.literal("wave"),
    y: num,
    amplitude: num,
    frequency: num,
    phase: num,
    width: num,
  }),
  z.object({
    ...base,
    kind: z.literal("ripple"),
    x: num,
    y: num,
    spacing: num.positive(),
    count: z.number().int().min(1).max(20),
    width: num,
    phase: num,
  }),
  z.object({ ...base, kind: z.literal("sparkle"), density: num.min(0).max(1), seed: num.optional() }),
]);

export const thumbnailSpecSchema = z.object({
  version: z.literal(1),
  duration: num.positive().max(60),
  poster: num.min(0).max(1).optional(),
  background: num.min(0).max(1).optional(),
  layers: z.array(layer).max(200),
}) as z.ZodType<ThumbnailSpec>;

/** An absolute http(s) URL, or a path on this site such as /assets/images/cover.png. */
export const thumbnailUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine(
    (value) => /^\/(?!\/)/.test(value) || /^https?:\/\//i.test(value),
    "must be an http(s) URL or a path starting with /",
  );

/**
 * What the thumbnail field stores. It is tagged so that values from before the field was removed (plain
 * image URL strings) are told apart and ignored: only values saved through the API since then render.
 */
export type StoredThumbnail = { type: "image"; url: string } | { type: "scene"; scene: ThumbnailSpec };

/** The tagged shape, as stored. */
export const storedThumbnailSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("image"), url: thumbnailUrlSchema }),
  z.object({ type: z.literal("scene"), scene: thumbnailSpecSchema }),
]) as z.ZodType<StoredThumbnail>;

function issueText(error: z.ZodError) {
  const issue = error.issues[0];
  const path = issue?.path.join(".");
  return path ? `${path}: ${issue?.message}` : issue?.message ?? "invalid";
}

/**
 * Accepts what the API is sent and returns what is stored:
 * - an image URL string → `{ type: "image", url }`
 * - a scene, as an object or as JSON text → `{ type: "scene", scene }`
 * - an already tagged value (what the API returns, sent back on save) → kept
 * - "" or null → null, which clears the field
 */
export const thumbnailInputSchema = z
  .union([z.null(), z.string(), z.record(z.string(), z.unknown())])
  .transform((value, ctx): StoredThumbnail | null => {
    const fail = (message: string) => {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `thumbnail ${message}` });
      return z.NEVER;
    };
    if (value === null) return null;
    let candidate: unknown = value;
    if (typeof value === "string") {
      const text = value.trim();
      if (!text) return null;
      if (!text.startsWith("{")) {
        const url = thumbnailUrlSchema.safeParse(text);
        return url.success ? { type: "image", url: url.data } : fail(issueText(url.error));
      }
      try {
        candidate = JSON.parse(text);
      } catch {
        return fail("is not valid JSON");
      }
    }
    if (candidate && typeof candidate === "object" && "type" in candidate) {
      const tagged = storedThumbnailSchema.safeParse(candidate);
      return tagged.success ? tagged.data : fail(`is invalid at ${issueText(tagged.error)}`);
    }
    const scene = thumbnailSpecSchema.safeParse(candidate);
    return scene.success ? { type: "scene", scene: scene.data } : fail(`scene is invalid at ${issueText(scene.error)}`);
  });

/**
 * The stored value if it is a usable tagged thumbnail, otherwise undefined. Old plain-string URLs and
 * anything written around the API read as "no thumbnail", so they never break or change a page.
 */
export function readThumbnail(value: unknown): StoredThumbnail | undefined {
  const parsed = storedThumbnailSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

import { postThumbnail, seriesThumbnail } from "./registry";
import { readThumbnail, thumbnailInputSchema, thumbnailSpecSchema } from "./schema";

const scene = {
  version: 1,
  duration: 4,
  layers: [
    {
      kind: "circle",
      x: 80,
      y: 45,
      r: 10,
      motion: [
        {
          prop: "r",
          keys: [
            [0, 10],
            [1, 20],
          ],
        },
      ],
    },
  ],
};

describe("thumbnailInputSchema", () => {
  it("stores an https URL or a site path as an image", () => {
    expect(thumbnailInputSchema.parse("https://cdn.example.com/a.png")).toEqual({
      type: "image",
      url: "https://cdn.example.com/a.png",
    });
    expect(thumbnailInputSchema.parse("  /assets/images/preview.png ")).toEqual({
      type: "image",
      url: "/assets/images/preview.png",
    });
  });

  it("rejects other schemes and protocol-relative URLs", () => {
    expect(thumbnailInputSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(thumbnailInputSchema.safeParse("//evil.example.com/a.png").success).toBe(false);
    expect(thumbnailInputSchema.safeParse("data:image/png;base64,AAAA").success).toBe(false);
  });

  it("stores a scene sent as an object or as JSON text", () => {
    expect(thumbnailInputSchema.parse(JSON.stringify(scene))).toEqual({ type: "scene", scene });
    expect(thumbnailInputSchema.parse(scene)).toEqual({ type: "scene", scene });
  });

  it("keeps a tagged value sent back unchanged, and checks it", () => {
    const tagged = { type: "scene", scene };
    expect(thumbnailInputSchema.parse(tagged)).toEqual(tagged);
    expect(thumbnailInputSchema.safeParse({ type: "image", url: "javascript:x" }).success).toBe(false);
  });

  it("clears the field with an empty value", () => {
    expect(thumbnailInputSchema.parse("")).toBeNull();
    expect(thumbnailInputSchema.parse(null)).toBeNull();
  });

  it("rejects broken JSON and invalid scenes with a useful message", () => {
    expect(thumbnailInputSchema.safeParse("{not json").error?.issues[0].message).toMatch(/not valid JSON/);
    const badKind = { ...scene, layers: [{ kind: "hexagon", x: 1 }] };
    expect(thumbnailInputSchema.safeParse(badKind).error?.issues[0].message).toMatch(/layers\.0/);
    const keysBack = {
      ...scene,
      layers: [
        {
          ...scene.layers[0],
          motion: [
            {
              prop: "r",
              keys: [
                [0.5, 1],
                [0.2, 2],
              ],
            },
          ],
        },
      ],
    };
    expect(thumbnailInputSchema.safeParse(keysBack).success).toBe(false);
  });
});

describe("readThumbnail", () => {
  it("ignores old plain-string URLs from before the field was removed", () => {
    expect(readThumbnail("https://images.unsplash.com/photo-1")).toBeUndefined();
  });

  it("reads nothing, rather than throwing, for values written around the API", () => {
    expect(readThumbnail(undefined)).toBeUndefined();
    expect(readThumbnail(scene)).toBeUndefined();
    expect(readThumbnail({ type: "scene", scene: { version: 2 } })).toBeUndefined();
  });

  it("reads tagged values", () => {
    expect(readThumbnail({ type: "scene", scene })).toEqual({ type: "scene", scene });
    expect(readThumbnail({ type: "image", url: "/a.png" })).toEqual({ type: "image", url: "/a.png" });
  });
});

describe("code scenes", () => {
  it("all pass the database schema, so they can be stored as they are", () => {
    const slugs = [
      "2026-review",
      "ai-adoption-how-ai-change-my-dev-life",
      "i-become-senior-engineer",
      "integrate-mermaidjs-with-reactjs",
      "how-to-integrate-microsoft-power-bi-with-reactjs",
      "micro-frontend-application-in-reactjs",
      "why-should-you-make-a-blog-website-as-software-engineer",
      "how-do-i-deal-with-incident-during-release",
      "how-do-i-conduct-a-code-review-wt6z2s",
      "a-post-with-no-hand-made-scene",
    ];
    for (const slug of slugs) expect(thumbnailSpecSchema.safeParse(postThumbnail(slug, slug)).success).toBe(true);
    expect(thumbnailSpecSchema.safeParse(seriesThumbnail("ai-adoption", "AI adoption")).success).toBe(true);
  });
});

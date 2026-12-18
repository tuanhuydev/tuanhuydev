import { generatedThumbnail, initials, postThumbnail, seriesThumbnail } from "./registry";
import { pointAlong, resolveLayer, valueAt } from "./render";
import type { Layer, ThumbnailSpec } from "./types";

describe("valueAt", () => {
  const keys: [number, number][] = [
    [0.2, 0],
    [0.6, 10],
  ];

  it("holds the first value before the first key and the last after the last", () => {
    expect(valueAt(keys, 0)).toBe(0);
    expect(valueAt(keys, 0.9)).toBe(10);
  });

  it("interpolates between keys", () => {
    expect(valueAt(keys, 0.4, "linear")).toBeCloseTo(5);
    expect(valueAt(keys, 0.4, "inOut")).toBeCloseTo(5);
    expect(valueAt(keys, 0.3, "inOut")).toBeLessThan(valueAt(keys, 0.3, "linear"));
  });

  it("jumps at the next key with step easing", () => {
    expect(valueAt(keys, 0.59, "step")).toBe(0);
    expect(valueAt(keys, 0.6, "step")).toBe(10);
  });
});

describe("resolveLayer", () => {
  it("sets animated properties and leaves the rest", () => {
    const layer: Layer = {
      kind: "circle",
      x: 10,
      y: 20,
      r: 2,
      motion: [
        {
          prop: "r",
          keys: [
            [0, 2],
            [1, 6],
          ],
          ease: "linear",
        },
      ],
    };
    const resolved = resolveLayer(layer, 0.5);
    expect(resolved).toMatchObject({ x: 10, y: 20, r: 4 });
    expect(layer.r).toBe(2);
  });
});

describe("pointAlong", () => {
  const path: [number, number][] = [
    [0, 0],
    [10, 0],
    [10, 10],
  ];

  it("walks the polyline by length", () => {
    expect(pointAlong(path, 0)).toEqual([0, 0]);
    expect(pointAlong(path, 0.25)).toEqual([5, 0]);
    expect(pointAlong(path, 0.75)).toEqual([10, 5]);
    expect(pointAlong(path, 1)).toEqual([10, 10]);
  });
});

describe("initials", () => {
  it("skips filler words", () => {
    expect(initials("Micro frontend application in reactjs")).toBe("M");
    expect(initials("How do I conduct a code review")).toBe("C");
    expect(initials("???")).toBe("·");
  });
});

describe("thumbnail specs", () => {
  const handMade: [string, ThumbnailSpec][] = [
    ...[
      "2026-review",
      "ai-adoption-how-ai-change-my-dev-life",
      "i-become-senior-engineer",
      "integrate-mermaidjs-with-reactjs",
      "how-to-integrate-microsoft-power-bi-with-reactjs",
      "micro-frontend-application-in-reactjs",
      "why-should-you-make-a-blog-website-as-software-engineer",
      "how-do-i-deal-with-incident-during-release",
      "how-do-i-conduct-a-code-review-wt6z2s",
    ].map((slug) => [slug, postThumbnail(slug, slug)] as [string, ThumbnailSpec]),
    ["series:ai-adoption", seriesThumbnail("ai-adoption", "AI adoption")],
  ];

  it.each(handMade)("%s is hand-made, not generated", (slug, spec) => {
    expect(spec).not.toEqual(generatedThumbnail(slug, slug));
  });

  it.each(handMade)("%s has keyframes in order, inside the loop", (_slug, spec) => {
    expect(spec.duration).toBeGreaterThan(0);
    for (const layer of spec.layers) {
      for (const motion of layer.motion ?? []) {
        expect(motion.keys.length).toBeGreaterThan(0);
        motion.keys.forEach(([t, value], i) => {
          expect(Number.isFinite(value)).toBe(true);
          expect(t).toBeGreaterThanOrEqual(0);
          expect(t).toBeLessThanOrEqual(1);
          if (i > 0) expect(t).toBeGreaterThanOrEqual(motion.keys[i - 1][0]);
        });
      }
    }
  });

  it("generates the same fallback for the same slug, and a different one for another", () => {
    expect(postThumbnail("new-post", "New post")).toEqual(postThumbnail("new-post", "New post"));
    expect(postThumbnail("new-post", "New post")).not.toEqual(postThumbnail("other-post", "Other post"));
  });

  it("keeps hand-made specs JSON-safe, so a builder or the database can store them", () => {
    for (const [, spec] of handMade) expect(JSON.parse(JSON.stringify(spec))).toEqual(spec);
  });
});

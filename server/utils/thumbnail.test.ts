import { normalizeThumbnail } from "./thumbnail";

describe("normalizeThumbnail", () => {
  it("leaves a body without the field untouched, so updates keep the stored thumbnail", () => {
    const body: { title: string; thumbnail?: unknown } = { title: "A" };
    expect(normalizeThumbnail(body)).toBe(body);
  });

  it("stores a scene sent as JSON text as a tagged object", () => {
    const scene = { version: 1, duration: 3, layers: [] };
    expect(normalizeThumbnail({ thumbnail: JSON.stringify(scene) }).thumbnail).toEqual({ type: "scene", scene });
  });

  it("clears the field with an empty string", () => {
    expect(normalizeThumbnail({ thumbnail: "" }).thumbnail).toBeNull();
  });

  it("throws a bad request for an invalid value", () => {
    expect(() => normalizeThumbnail({ thumbnail: "javascript:alert(1)" })).toThrow(/thumbnail/);
  });
});

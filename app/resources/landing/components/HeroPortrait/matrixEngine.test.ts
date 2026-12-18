import {
  GLYPH_COUNT,
  cellSizeFor,
  clearDelays,
  glyphIndex,
  gridFor,
  hasContrast,
  introDelays,
  luma,
  normalize,
} from "./matrixEngine";

describe("matrixEngine", () => {
  it("maps levels across the full glyph ramp", () => {
    expect(glyphIndex(0)).toBe(0);
    expect(glyphIndex(1)).toBe(GLYPH_COUNT - 1);
    expect(glyphIndex(-2)).toBe(0);
    expect(glyphIndex(5)).toBe(GLYPH_COUNT - 1);
    const seen = new Set<number>();
    for (let l = 0; l <= 1; l += 0.01) seen.add(glyphIndex(l));
    expect(seen.size).toBe(GLYPH_COUNT);
  });

  it("is monotonic in luminance", () => {
    let prev = -1;
    for (let l = 0; l <= 1; l += 0.05) {
      const g = glyphIndex(l);
      expect(g).toBeGreaterThanOrEqual(prev);
      prev = g;
    }
  });

  it("computes luma in 0–1", () => {
    expect(luma(0, 0, 0)).toBe(0);
    expect(luma(255, 255, 255)).toBeCloseTo(1);
    expect(luma(0, 255, 0)).toBeGreaterThan(luma(255, 0, 0));
  });

  it("normalizes a narrow range to span 0–1", () => {
    const input = Float32Array.from({ length: 100 }, (_, i) => 0.4 + (i / 99) * 0.2);
    const out = normalize(input, 1, 0, 1);
    expect(out[0]).toBeCloseTo(0);
    expect(out[99]).toBeCloseTo(1);
  });

  it("sizes cells denser on small screens", () => {
    expect(cellSizeFor(260)).toBe(6);
    expect(cellSizeFor(420)).toBe(7);
    expect(cellSizeFor(500)).toBe(8);
    expect(gridFor(480, 480)).toEqual({ cell: 8, cols: 60, rows: 60 });
  });

  it("reveals the center before the corners", () => {
    const cols = 21;
    const rows = 21;
    const d = introDelays(cols, rows);
    const center = d[10 * cols + 10];
    const corner = d[0];
    expect(center).toBeLessThan(0.2);
    expect(corner).toBeGreaterThan(0.75);
    for (const v of d) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  it("covers the frame fully with the grid", () => {
    expect(gridFor(229, 229)).toEqual({ cell: 6, cols: 39, rows: 39 });
  });

  it("clears cells in a scattered, not spatial, order", () => {
    const cols = 20;
    const d = clearDelays(cols, 20);
    const firstRow = Array.from(d.slice(0, cols));
    const avg = firstRow.reduce((a, b) => a + b, 0) / cols;
    expect(avg).toBeGreaterThan(0.25);
    expect(avg).toBeLessThan(0.75);
    expect(new Set(firstRow.map((v) => v.toFixed(3))).size).toBeGreaterThan(15);
  });

  it("detects a blank sample", () => {
    expect(hasContrast(new Float32Array(100))).toBe(false);
    expect(hasContrast(Float32Array.from([0.1, 0.5, 0.9]))).toBe(true);
  });
});

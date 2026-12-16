import { TRANSPARENT, type DiagramElement, type Point } from "./model";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ElementMap = Map<string, DiagramElement>;

export function toMap(elements: DiagramElement[]): ElementMap {
  return new Map(elements.map((el) => [el.id, el]));
}

export function isLinear(el: DiagramElement): boolean {
  return el.type === "arrow" || el.type === "line" || el.type === "freedraw";
}

export function isShape(el: DiagramElement): boolean {
  return el.type === "rectangle" || el.type === "diamond" || el.type === "ellipse" || el.type === "sticky";
}

/** Elements an arrow may attach to. */
export function isBindable(el: DiagramElement): boolean {
  return isShape(el) || el.type === "text";
}

/** Elements whose text can be edited (shape labels, free text, arrow labels). */
export function canHoldText(el: DiagramElement): boolean {
  return el.type !== "freedraw";
}

export function centerOf(el: DiagramElement): Point {
  return [el.x + el.width / 2, el.y + el.height / 2];
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/** Where a ray from the shape's center toward `target` leaves the shape (plus a small gap). */
export function edgeToward(el: DiagramElement, target: Point, gap = 6): Point {
  const [cx, cy] = centerOf(el);
  const dx = target[0] - cx;
  const dy = target[1] - cy;
  if (dx === 0 && dy === 0) return [cx, cy];
  const hw = el.width / 2 + gap;
  const hh = el.height / 2 + gap;
  let scale: number;
  if (el.type === "ellipse") {
    scale = 1 / Math.sqrt((dx * dx) / (hw * hw) + (dy * dy) / (hh * hh));
  } else if (el.type === "diamond") {
    scale = 1 / (Math.abs(dx) / hw + Math.abs(dy) / hh);
  } else {
    scale = Math.min(dx !== 0 ? hw / Math.abs(dx) : Infinity, dy !== 0 ? hh / Math.abs(dy) : Infinity);
  }
  return [cx + dx * scale, cy + dy * scale];
}

/** Points of a linear element with bound endpoints snapped to their shapes' current edges. */
export function resolvePoints(el: DiagramElement, map: ElementMap): Point[] {
  const pts: Point[] =
    el.points && el.points.length > 0
      ? el.points
      : [
          [el.x, el.y],
          [el.x + el.width, el.y + el.height],
        ];
  if (el.type === "freedraw" || pts.length < 2) return pts;
  const start = el.startBinding ? map.get(el.startBinding) : undefined;
  const end = el.endBinding ? map.get(el.endBinding) : undefined;
  if (!start && !end) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const startRef = start ? centerOf(start) : first;
  const endRef = end ? centerOf(end) : last;
  const resolvedStart = start ? edgeToward(start, pts.length > 2 ? pts[1] : endRef) : first;
  const resolvedEnd = end ? edgeToward(end, pts.length > 2 ? pts[pts.length - 2] : startRef) : last;
  return [resolvedStart, ...pts.slice(1, -1), resolvedEnd];
}

export function boundsOf(el: DiagramElement, map: ElementMap): Box {
  if (isLinear(el)) {
    const pts = resolvePoints(el, map);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    return {
      x: minX,
      y: minY,
      width: Math.max(1, Math.max(...xs) - minX),
      height: Math.max(1, Math.max(...ys) - minY),
    };
  }
  return { x: el.x, y: el.y, width: el.width, height: el.height };
}

export function unionBounds(boxes: Box[]): Box | null {
  if (boxes.length === 0) return null;
  const minX = Math.min(...boxes.map((b) => b.x));
  const minY = Math.min(...boxes.map((b) => b.y));
  const maxX = Math.max(...boxes.map((b) => b.x + b.width));
  const maxY = Math.max(...boxes.map((b) => b.y + b.height));
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function contentBounds(elements: DiagramElement[]): Box | null {
  const map = toMap(elements);
  return unionBounds(elements.map((el) => boundsOf(el, map)));
}

export function boxContains(outer: Box, inner: Box): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

export function boxesOverlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function normalizeBox(a: Point, b: Point): Box {
  return {
    x: Math.min(a[0], b[0]),
    y: Math.min(a[1], b[1]),
    width: Math.abs(a[0] - b[0]),
    height: Math.abs(a[1] - b[1]),
  };
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return distance(p, a);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSq));
  return distance(p, [a[0] + t * dx, a[1] + t * dy]);
}

/**
 * Hit test in world coordinates. Empty, unfilled shapes only hit near their
 * outline (like Excalidraw), so you can still click/marquee "through" them;
 * `interior` forces a whole-area test (used for arrow binding).
 */
export function hitTest(el: DiagramElement, p: Point, map: ElementMap, tol: number, interior = false): boolean {
  if (isLinear(el)) {
    const pts = resolvePoints(el, map);
    if (pts.length === 1) return distance(p, pts[0]) <= tol + el.strokeWidth;
    for (let i = 0; i < pts.length - 1; i++) {
      if (distanceToSegment(p, pts[i], pts[i + 1]) <= tol + el.strokeWidth / 2) return true;
    }
    if (el.text && pts.length >= 2) {
      const mid: Point = [(pts[0][0] + pts[pts.length - 1][0]) / 2, (pts[0][1] + pts[pts.length - 1][1]) / 2];
      if (distance(p, mid) <= tol + 14) return true;
    }
    return false;
  }

  const filled =
    interior ||
    el.type === "text" ||
    el.type === "sticky" ||
    el.backgroundColor !== TRANSPARENT ||
    Boolean(el.text && el.text.trim());
  const hw = el.width / 2;
  const hh = el.height / 2;
  const dx = p[0] - (el.x + hw);
  const dy = p[1] - (el.y + hh);
  const innerW = Math.max(1, hw - tol);
  const innerH = Math.max(1, hh - tol);

  if (el.type === "ellipse") {
    if ((dx * dx) / (hw + tol) ** 2 + (dy * dy) / (hh + tol) ** 2 > 1) return false;
    return filled || (dx * dx) / (innerW * innerW) + (dy * dy) / (innerH * innerH) >= 1;
  }
  if (el.type === "diamond") {
    if (Math.abs(dx) / (hw + tol) + Math.abs(dy) / (hh + tol) > 1) return false;
    return filled || Math.abs(dx) / innerW + Math.abs(dy) / innerH >= 1;
  }
  if (Math.abs(dx) > hw + tol || Math.abs(dy) > hh + tol) return false;
  return filled || Math.abs(dx) > innerW || Math.abs(dy) > innerH;
}

export function elementAt(
  elements: DiagramElement[],
  p: Point,
  map: ElementMap,
  tol: number,
): DiagramElement | undefined {
  for (let i = elements.length - 1; i >= 0; i--) {
    if (hitTest(elements[i], p, map, tol)) return elements[i];
  }
  return undefined;
}

export function bindableAt(
  elements: DiagramElement[],
  p: Point,
  map: ElementMap,
  tol: number,
  excludeIds: (string | null | undefined)[] = [],
): DiagramElement | undefined {
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (!isBindable(el) || excludeIds.includes(el.id)) continue;
    if (hitTest(el, p, map, tol, true)) return el;
  }
  return undefined;
}

/** Snap a drag direction to 15° steps (shift while drawing a line/arrow). */
export function snapAngle(start: Point, p: Point): Point {
  const dx = p[0] - start[0];
  const dy = p[1] - start[1];
  const length = Math.hypot(dx, dy);
  const step = Math.PI / 12;
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;
  return [start[0] + Math.cos(angle) * length, start[1] + Math.sin(angle) * length];
}

/** Move elements by (dx, dy), including raw linear points. */
export function translateElements(elements: DiagramElement[], dx: number, dy: number): DiagramElement[] {
  return elements.map((el) => ({
    ...el,
    x: el.x + dx,
    y: el.y + dy,
    points: el.points?.map(([x, y]) => [x + dx, y + dy] as Point),
  }));
}

/**
 * Copy elements with fresh ids. Bindings between copied elements are kept;
 * bindings to anything outside the copied set are frozen into plain points.
 */
export function cloneElements(source: DiagramElement[], context: DiagramElement[], offset: number): DiagramElement[] {
  const idMap = new Map(source.map((el) => [el.id, crypto.randomUUID()]));
  const map = toMap([...context, ...source]);
  return source.map((el) => {
    const copy: DiagramElement = { ...el, id: idMap.get(el.id)!, x: el.x + offset, y: el.y + offset };
    if (isLinear(el)) {
      copy.points = resolvePoints(el, map).map(([x, y]) => [x + offset, y + offset] as Point);
      copy.startBinding = (el.startBinding && idMap.get(el.startBinding)) || null;
      copy.endBinding = (el.endBinding && idMap.get(el.endBinding)) || null;
    }
    return copy;
  });
}

/** Remove elements; arrows that were attached to them stay, with that end frozen in place. */
export function removeElements(elements: DiagramElement[], ids: Iterable<string>): DiagramElement[] {
  const removed = new Set(ids);
  const map = toMap(elements);
  return elements
    .filter((el) => !removed.has(el.id))
    .map((el) => {
      if (!isLinear(el)) return el;
      const startGone = Boolean(el.startBinding && removed.has(el.startBinding));
      const endGone = Boolean(el.endBinding && removed.has(el.endBinding));
      if (!startGone && !endGone) return el;
      return {
        ...el,
        points: resolvePoints(el, map),
        startBinding: startGone ? null : el.startBinding,
        endBinding: endGone ? null : el.endBinding,
      };
    });
}

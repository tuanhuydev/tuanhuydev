import { TEXT_WIDTH_PX } from "./pageGeometry";

interface NodeLike {
  type: string;
  children?: NodeLike[];
  data?: unknown;
}

/**
 * Every diagram node, in document order, at any depth (inside list items and
 * table cells too). The renderer draws one picture per entry and the exporters
 * consume them with a running index, so both sides MUST use this order.
 */
export function collectDiagrams<T extends NodeLike>(root: T): NodeLike[] {
  const out: NodeLike[] = [];
  const walk = (node: NodeLike): void => {
    if (node.type === "diagram") out.push(node);
    for (const child of node.children ?? []) walk(child);
  };
  walk(root);
  return out;
}

/** Approximate on-page size of a diagram, from its element bounds. */
export function diagramSize(node: NodeLike): { width: number; height: number } {
  const els =
    (node.data as { elements?: { x: number; y: number; width: number; height: number }[] } | undefined)?.elements ?? [];
  if (els.length === 0) return { width: TEXT_WIDTH_PX, height: 60 };
  const w = Math.max(...els.map((e) => e.x + e.width)) - Math.min(...els.map((e) => e.x));
  const h = Math.max(...els.map((e) => e.y + e.height)) - Math.min(...els.map((e) => e.y));
  return { width: w + 32, height: h + 32 };
}

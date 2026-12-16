// Diagram element model (v2). One flat, ordered list of elements — later
// elements paint on top. Linear elements (arrow/line/freedraw) store absolute
// points; arrow/line endpoints can be bound to a shape, in which case the
// endpoint is re-derived from the shape's current position at render time.

export type ElementType = "rectangle" | "diamond" | "ellipse" | "sticky" | "text" | "arrow" | "line" | "freedraw";

export type StrokeStyle = "solid" | "dashed" | "dotted";
export type Roundness = "sharp" | "round";
export type Point = [number, number];

export interface DiagramElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  points?: Point[];
  startBinding?: string | null;
  endBinding?: string | null;
  text?: string;
  strokeColor: string;
  backgroundColor: string;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  roundness: Roundness;
  opacity: number;
  fontSize: number;
  verticalAlign?: "top" | "middle";
}

export interface DiagramData {
  version: 2;
  elements: DiagramElement[];
}

export type ElementStyle = Pick<
  DiagramElement,
  "strokeColor" | "backgroundColor" | "strokeWidth" | "strokeStyle" | "roundness" | "opacity" | "fontSize"
>;

/** Theme-following ink: dark on light pages, light on dark pages. */
export const AUTO_COLOR = "auto";
export const TRANSPARENT = "transparent";
export const STICKY_COLOR = "#fff3bf";
export const STICKY_INK = "#1e1e1e";

export const DEFAULT_STYLE: ElementStyle = {
  strokeColor: AUTO_COLOR,
  backgroundColor: TRANSPARENT,
  strokeWidth: 2,
  strokeStyle: "solid",
  roundness: "round",
  opacity: 100,
  fontSize: 16,
};

export const STROKE_COLORS = [AUTO_COLOR, "#e03131", "#2f9e44", "#1971c2", "#f08c00"];
// Translucent fills so the same swatch reads well on both light and dark pages.
export const BACKGROUND_COLORS = [
  TRANSPARENT,
  "rgba(255, 135, 135, 0.35)",
  "rgba(105, 219, 124, 0.35)",
  "rgba(116, 192, 252, 0.35)",
  "rgba(255, 212, 59, 0.4)",
];
export const STICKY_COLORS = [STICKY_COLOR, "#ffd8a8", "#d3f9d8", "#d0ebff", "#f3d9fa"];
export const FONT_SIZES = [
  { label: "S", value: 14 },
  { label: "M", value: 16 },
  { label: "L", value: 22 },
  { label: "XL", value: 30 },
];
export const FONT_FAMILY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
export const LINE_HEIGHT = 1.3;

export function newId(): string {
  return crypto.randomUUID();
}

export function createElement(
  type: ElementType,
  partial: Partial<DiagramElement>,
  style: ElementStyle = DEFAULT_STYLE,
): DiagramElement {
  const typeDefaults: Partial<DiagramElement> =
    type === "sticky"
      ? { backgroundColor: STICKY_COLOR, roundness: "sharp" }
      : type === "text"
      ? { backgroundColor: TRANSPARENT }
      : {};
  return {
    id: newId(),
    type,
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    ...style,
    ...typeDefaults,
    ...partial,
  };
}

let measureCtx: CanvasRenderingContext2D | null = null;

/** Pixel size of a (possibly multi-line) text block at the given font size. */
export function measureText(text: string, fontSize: number): { width: number; height: number } {
  if (!measureCtx) measureCtx = document.createElement("canvas").getContext("2d");
  const lines = (text || " ").split("\n");
  let width = fontSize;
  if (measureCtx) {
    measureCtx.font = `${fontSize}px ${FONT_FAMILY}`;
    width = Math.max(...lines.map((line) => measureCtx!.measureText(line || " ").width));
  }
  return { width: Math.ceil(width) + 4, height: Math.ceil(lines.length * fontSize * LINE_HEIGHT) };
}

interface LegacyCard {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
}
interface LegacyConnection {
  id: string;
  fromId: string;
  toId: string;
}

/**
 * Accepts whatever was saved in a document and returns v2 data. v1 diagrams
 * ({cards, connections}) become rectangles + bound arrows, so older .odx
 * files keep opening.
 */
export function normalizeDiagramData(raw: unknown): DiagramData {
  const value = (raw ?? {}) as Record<string, unknown>;
  if (Array.isArray(value.elements)) {
    return {
      version: 2,
      elements: (value.elements as DiagramElement[]).map((el) => ({ ...DEFAULT_STYLE, ...el })),
    };
  }
  const cards = Array.isArray(value.cards) ? (value.cards as LegacyCard[]) : [];
  const connections = Array.isArray(value.connections) ? (value.connections as LegacyConnection[]) : [];
  const elements: DiagramElement[] = cards.map((card) =>
    createElement("rectangle", {
      id: card.id,
      x: card.x,
      y: card.y,
      width: card.width,
      height: card.height,
      text: card.text,
    }),
  );
  const byId = new Map(cards.map((card) => [card.id, card]));
  for (const conn of connections) {
    const from = byId.get(conn.fromId);
    const to = byId.get(conn.toId);
    if (!from || !to) continue;
    elements.push(
      createElement("arrow", {
        id: conn.id,
        points: [
          [from.x + from.width / 2, from.y + from.height / 2],
          [to.x + to.width / 2, to.y + to.height / 2],
        ],
        startBinding: from.id,
        endBinding: to.id,
      }),
    );
  }
  return { version: 2, elements };
}

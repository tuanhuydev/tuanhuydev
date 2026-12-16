// Draws a diagram as a standalone SVG / PNG, for exporting to Word.
// (The on-screen renderer uses HTML labels; a standalone image needs plain SVG text.)
import { collectDiagrams } from "../../shared/export/diagrams";
import { boundsOf, contentBounds, resolvePoints, toMap, type ElementMap } from "./geometry";
import {
  AUTO_COLOR,
  FONT_FAMILY,
  LINE_HEIGHT,
  STICKY_INK,
  TRANSPARENT,
  measureText,
  type DiagramData,
  type DiagramElement,
  type Point,
} from "./model";

const INK = "#1e1e1e";
const PADDING = 16;

const esc = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function color(c: string): string {
  return c === AUTO_COLOR ? INK : c;
}

function wrap(text: string, fontSize: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && measureText(candidate, fontSize).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  return lines;
}

function label(el: DiagramElement, map: ElementMap): string {
  if (!el.text) return "";
  const ink = el.type === "sticky" && el.strokeColor === AUTO_COLOR ? STICKY_INK : color(el.strokeColor);
  let cx: number;
  let cy: number;
  let width: number;
  let anchor = "middle";
  if (el.type === "arrow" || el.type === "line") {
    const pts = resolvePoints(el, map);
    const a = pts[0];
    const b = pts[pts.length - 1];
    cx = (a[0] + b[0]) / 2;
    cy = (a[1] + b[1]) / 2;
    width = 240;
  } else if (el.type === "text") {
    cx = el.x;
    cy = el.y + el.height / 2;
    width = Math.max(el.width, 20);
    anchor = "start";
  } else {
    cx = el.x + el.width / 2;
    cy = el.y + el.height / 2;
    width = Math.max(20, el.width - (el.type === "diamond" ? el.width * 0.36 : 12));
  }
  const lines = wrap(el.text, el.fontSize, width);
  const lineHeight = el.fontSize * LINE_HEIGHT;
  const total = lines.length * lineHeight;
  let top = cy - total / 2;
  if (el.verticalAlign === "top" && el.type !== "arrow" && el.type !== "line") top = el.y + 6;
  const spans = lines
    .map(
      (l, i) =>
        `<text x="${cx}" y="${top + lineHeight * i + el.fontSize}" text-anchor="${anchor}" font-size="${
          el.fontSize
        }" fill="${ink}">${esc(l)}</text>`,
    )
    .join("");
  return spans;
}

function shape(el: DiagramElement, map: ElementMap): string {
  const stroke = color(el.strokeColor);
  const fill = el.backgroundColor === TRANSPARENT ? "none" : el.backgroundColor;
  const dash =
    el.strokeStyle === "dashed"
      ? ` stroke-dasharray="${el.strokeWidth * 4} ${el.strokeWidth * 3}"`
      : el.strokeStyle === "dotted"
      ? ` stroke-dasharray="0.1 ${el.strokeWidth * 2.6}"`
      : "";
  const strokeOnly = `stroke="${stroke}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"`;
  const common = `${strokeOnly}${dash} fill="${fill}"`;
  const line = `${strokeOnly}${dash} fill="none"`;
  switch (el.type) {
    case "rectangle": {
      const r = el.roundness === "round" ? Math.min(14, el.width * 0.2, el.height * 0.2) : 0;
      return `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${r}" ry="${r}" ${common}/>`;
    }
    case "sticky":
      return `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${
        el.roundness === "round" ? 10 : 3
      }" fill="${fill === "none" ? "#fff3bf" : fill}" stroke="${
        el.strokeColor === AUTO_COLOR ? "rgba(0,0,0,0.12)" : stroke
      }" stroke-width="1"/>`;
    case "ellipse":
      return `<ellipse cx="${el.x + el.width / 2}" cy="${el.y + el.height / 2}" rx="${el.width / 2}" ry="${
        el.height / 2
      }" ${common}/>`;
    case "diamond": {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      return `<polygon points="${cx},${el.y} ${el.x + el.width},${cy} ${cx},${el.y + el.height} ${
        el.x
      },${cy}" ${common}/>`;
    }
    case "arrow":
    case "line": {
      const pts = resolvePoints(el, map);
      const d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0]} ${p[1]}`).join(" ");
      let out = `<path d="${d}" ${line}/>`;
      if (el.type === "arrow" && pts.length >= 2) {
        const from = pts[pts.length - 2];
        const to = pts[pts.length - 1];
        const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
        const len = Math.min(10 + el.strokeWidth * 2.5, Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.6);
        const a: Point = [to[0] - len * Math.cos(angle - 0.45), to[1] - len * Math.sin(angle - 0.45)];
        const b: Point = [to[0] - len * Math.cos(angle + 0.45), to[1] - len * Math.sin(angle + 0.45)];
        out += `<path d="M ${a[0]} ${a[1]} L ${to[0]} ${to[1]} L ${b[0]} ${b[1]}" ${strokeOnly} fill="none"/>`;
      }
      return out;
    }
    case "freedraw": {
      const pts = el.points ?? [];
      if (pts.length === 0) return "";
      return `<path d="${pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0]} ${p[1]}`).join(" ")}" ${line}/>`;
    }
    default:
      return "";
  }
}

export interface DiagramSvg {
  svg: string;
  width: number;
  height: number;
}

export function diagramToSvg(data: DiagramData): DiagramSvg | null {
  const bounds = contentBounds(data.elements);
  if (!bounds) return null;
  const map = toMap(data.elements);
  const x = bounds.x - PADDING;
  const y = bounds.y - PADDING;
  const width = Math.ceil(bounds.width + PADDING * 2);
  const height = Math.ceil(bounds.height + PADDING * 2);
  const body = data.elements
    .map((el) => `<g opacity="${el.opacity / 100}">${shape(el, map)}${label(el, map)}</g>`)
    .join("");
  void boundsOf;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}" font-family="${esc(
    FONT_FAMILY,
  )}">${body}</svg>`;
  return { svg, width, height };
}

export interface DiagramPng {
  png: Uint8Array;
  width: number;
  height: number;
}

export async function diagramToPng(data: DiagramData, scale = 2): Promise<DiagramPng | null> {
  const drawn = diagramToSvg(data);
  if (!drawn) return null;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(drawn.svg)}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(drawn.width * scale);
  canvas.height = Math.round(drawn.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return null;
  return { png: new Uint8Array(await blob.arrayBuffer()), width: drawn.width, height: drawn.height };
}

/** Rasterises every top-level diagram in a serialized document, in order. */
export async function renderDocumentDiagrams(documentJson: string): Promise<DiagramPng[]> {
  if (!documentJson.includes('"type":"diagram"')) return [];
  const root = JSON.parse(documentJson).root as { type: string; children?: never[] };
  const out: DiagramPng[] = [];
  // Same order the exporters read them in, including diagrams nested in lists and table cells.
  for (const node of collectDiagrams(root)) {
    // Keep indexes aligned with the exporter even when a diagram is empty.
    const data = node.data as DiagramData | undefined;
    const png = data ? await diagramToPng(data) : null;
    out.push(png ?? { png: new Uint8Array(), width: 0, height: 0 });
  }
  return out;
}

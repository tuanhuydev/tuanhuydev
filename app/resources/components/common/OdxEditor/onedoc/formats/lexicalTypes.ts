// Minimal shape of Lexical's serialized editor state, as far as the format
// converters need it. Unknown node types are tolerated and skipped.
export interface LexNode {
  type: string;
  children?: LexNode[];
  text?: string;
  format?: number | string;
  style?: string;
  indent?: number;
  tag?: string;
  listType?: "bullet" | "number" | "check";
  start?: number;
  checked?: boolean;
  url?: string;
  language?: string | null;
  headerState?: number;
  colSpan?: number;
  colWidths?: number[];
  data?: unknown;
  imgUrl?: string;
  link?: string;
  alt?: string;
  description?: string;
}

export interface LexRoot {
  root: LexNode;
}

// Lexical's text format bit flags.
export const FORMAT_BOLD = 1;
export const FORMAT_ITALIC = 2;
export const FORMAT_STRIKE = 4;
export const FORMAT_UNDERLINE = 8;
export const FORMAT_CODE = 16;
export const FORMAT_SUB = 32;
export const FORMAT_SUP = 64;
export const FORMAT_HIGHLIGHT = 128;

export function parseDocument(json: string): LexNode {
  const parsed = JSON.parse(json) as LexRoot;
  if (!parsed || !parsed.root) throw new Error("Not a One Doc document.");
  return parsed.root;
}

export function textFormat(node: LexNode): number {
  return typeof node.format === "number" ? node.format : 0;
}

export function paragraphAlign(node: LexNode): "left" | "center" | "right" | "justify" | null {
  const f = node.format;
  return f === "center" || f === "right" || f === "justify" ? f : null;
}

/** Parse an inline `style` string ("color: red; font-size: 14px") into a map. */
export function parseStyle(style: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!style) return out;
  for (const part of style.split(";")) {
    const i = part.indexOf(":");
    if (i === -1) continue;
    const key = part.slice(0, i).trim().toLowerCase();
    const value = part.slice(i + 1).trim();
    if (key && value) out[key] = value;
  }
  return out;
}

/** Plain text of a node and everything below it. */
export function plainText(node: LexNode): string {
  if (node.type === "linebreak") return "\n";
  if (typeof node.text === "string") return node.text;
  return (node.children ?? []).map(plainText).join("");
}

// The one place that decides which parts of a document an audience may see.
// Pure and dependency-free so the same rules (docs/private-blocks.md) can be
// ported to another language and checked against test-fixtures/privacy/cases.json.
//
// Fail closed: anything ambiguous is treated as private.

export type Audience = "owner" | "ai" | "client" | "index";

export interface FilterOptions {
  /** Line that stands in for a withheld region for the `ai` audience. */
  placeholder?: string;
}

export interface FilterResult {
  text: string;
  /** Number of outermost private regions found (0 for `owner`, which withholds nothing). */
  withheldRegions: number;
  /** Non-empty blank-line-separated chunks in `text`, placeholders excluded (approximate). */
  servedBlocks: number;
}

export const DEFAULT_PLACEHOLDER = "[1 block withheld]";

// Blockquote and list markers may precede a container line (`> :::private`,
// `- :::private`); strip them so such lines are still recognised.
const PREFIX = /^(?:\s*(?:>|[-+*]\s|\d{1,9}[.)]\s))*\s*/;
const PRIVATE_OPENER = /^:{3,}\s*[{.\s]*private\b/i;
const OTHER_OPENER = /^:{3,}\s*[^:\s]/;
const CLOSER = /^:{3,}\s*$/;

const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})(.*)$/;

/** Marks lines that sit inside a CLOSED code fence (fence lines included). */
function fencedLines(lines: string[]): boolean[] {
  const fenced = new Array<boolean>(lines.length).fill(false);
  let i = 0;
  while (i < lines.length) {
    const open = FENCE_OPEN.exec(lines[i]);
    // A backtick fence's info string may not contain a backtick (CommonMark).
    if (!open || (open[1][0] === "`" && open[2].includes("`"))) {
      i++;
      continue;
    }
    const char = open[1][0];
    const len = open[1].length;
    let close = -1;
    for (let j = i + 1; j < lines.length; j++) {
      const m = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(lines[j]);
      if (m && m[1][0] === char && m[1].length >= len) {
        close = j;
        break;
      }
    }
    if (close === -1) {
      // Never closed: the opener is plain text. Rescan from the next line so a
      // later :::private is still honoured.
      i++;
      continue;
    }
    for (let k = i; k <= close; k++) fenced[k] = true;
    i = close + 1;
  }
  return fenced;
}

const colonRun = (core: string): number => /^:+/.exec(core)![0].length;

interface Region {
  /** First and last line (inclusive) of an outermost private region. */
  start: number;
  end: number;
  /** False when the region ran to the end of the file without a closer. */
  closed: boolean;
}

function findRegions(lines: string[]): Region[] {
  const fenced = fencedLines(lines);
  // Open containers, innermost last. A closer only closes a container whose opener
  // had no more colons than the closer (so ::::private survives a bare ::: inside).
  const stack: { isPrivate: boolean; colons: number }[] = [];
  const regions: Region[] = [];
  let open: Region | null = null;
  for (let i = 0; i < lines.length; i++) {
    const insidePrivate = stack.some((c) => c.isPrivate);
    if (!fenced[i]) {
      const core = lines[i].replace(PREFIX, "");
      if (PRIVATE_OPENER.test(core)) {
        if (!insidePrivate) open = { start: i, end: i, closed: false };
        stack.push({ isPrivate: true, colons: colonRun(core) });
      } else if (OTHER_OPENER.test(core)) {
        stack.push({ isPrivate: false, colons: colonRun(core) });
      } else if (CLOSER.test(core) && stack.length > 0) {
        // A shorter closer is plain text; the container stays open (fails closed).
        if (colonRun(core) >= stack[stack.length - 1].colons) stack.pop();
      }
    }
    if (open) {
      open.end = i;
      if (!stack.some((c) => c.isPrivate)) {
        open.closed = true;
        regions.push(open);
        open = null;
      }
    }
  }
  // Unclosed private container: private until EOF.
  if (open) regions.push(open);
  return regions;
}

function countServed(lines: string[], placeholder: string | null): number {
  let chunks = 0;
  let inChunk = false;
  for (const line of lines) {
    if (line.trim() === "") {
      inChunk = false;
    } else if (!inChunk && line !== placeholder) {
      chunks++;
      inChunk = true;
    }
  }
  return chunks;
}

export function filterMarkdown(source: string, audience: Audience, opts: FilterOptions = {}): FilterResult {
  const placeholder = opts.placeholder ?? DEFAULT_PLACEHOLDER;
  const normalized = source.replace(/\r\n?/g, "\n");
  const trailingNewline = normalized.endsWith("\n");
  const lines = (trailingNewline ? normalized.slice(0, -1) : normalized).split("\n");
  if (normalized === "") lines.length = 0;

  if (audience === "owner") {
    return { text: normalized, withheldRegions: 0, servedBlocks: countServed(lines, null) };
  }

  const regions = findRegions(lines);
  const out: string[] = [];
  let removedAt = -1; // length of `out` when the last region was removed
  let i = 0;
  let r = 0;
  while (i < lines.length) {
    if (r < regions.length && i === regions[r].start) {
      if (audience === "ai") {
        out.push(placeholder);
      } else {
        removedAt = out.length;
      }
      i = regions[r].end + 1;
      r++;
      if (audience !== "ai") {
        // Don't leave a doubled blank line (or a leading one) where the region was.
        while (i < lines.length && lines[i].trim() === "" && (out.length === 0 || out[out.length - 1].trim() === ""))
          i++;
      }
      continue;
    }
    out.push(lines[i]);
    i++;
  }
  // A region removed at the very end must not leave trailing blank lines behind.
  if (removedAt !== -1 && out.slice(removedAt).every((l) => l.trim() === "")) {
    while (out.length > 0 && out[out.length - 1].trim() === "") out.pop();
  }

  let text = out.join("\n");
  if (trailingNewline && text !== "") text += "\n";
  return {
    text,
    withheldRegions: regions.length,
    servedBlocks: countServed(out, audience === "ai" ? placeholder : null),
  };
}

export interface MarkdownSegment {
  kind: "public" | "private";
  /** For a private segment: the lines between its fences (the fences themselves are dropped). */
  text: string;
}

/**
 * Splits markdown into public and private segments using the same parser as
 * filterMarkdown. For callers that must act on private regions (paste, import)
 * rather than withhold them; never use it to decide what another audience sees.
 */
export function segmentMarkdown(source: string): MarkdownSegment[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const segments: MarkdownSegment[] = [];
  let at = 0;
  const pushPublic = (to: number): void => {
    if (to > at) segments.push({ kind: "public", text: lines.slice(at, to).join("\n") });
  };
  for (const region of findRegions(lines)) {
    pushPublic(region.start);
    const inner = lines.slice(region.start + 1, region.closed ? region.end : region.end + 1);
    segments.push({ kind: "private", text: inner.join("\n") });
    at = region.end + 1;
  }
  pushPublic(lines.length);
  return segments;
}

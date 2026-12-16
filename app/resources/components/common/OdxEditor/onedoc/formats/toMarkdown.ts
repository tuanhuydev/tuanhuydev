import {
  FORMAT_BOLD,
  FORMAT_CODE,
  FORMAT_HIGHLIGHT,
  FORMAT_ITALIC,
  FORMAT_STRIKE,
  FORMAT_SUB,
  FORMAT_SUP,
  FORMAT_UNDERLINE,
  parseDocument,
  plainText,
  textFormat,
  type LexNode,
} from "./lexicalTypes";

import { adBannerToMarkdown } from "../shared/adBanner";

/** Fenced-code language used to keep diagrams lossless inside Markdown. */
export const DIAGRAM_FENCE = "onedoc-diagram";

function escapeText(text: string, inTable = false): string {
  let out = text.replace(/([\\`*_[\]<>])/g, "\\$1");
  // A text run that starts with ::: would read as a container fence (and ":::private"
  // would hide the rest of the document), so keep it literal.
  out = out.replace(/^(\s*)(:{3,})/, "$1\\$2");
  if (inTable) out = out.replace(/\|/g, "\\|");
  return out;
}

function escapeLineStart(line: string): string {
  return line.replace(/^(\s*)([#>+-])(\s|$)/, "$1\\$2$3").replace(/^(\s*)(\d+)([.)])(\s|$)/, "$1$2\\$3$4");
}

function wrapInline(text: string, format: number): string {
  if (text === "") return "";
  // Delimiters must hug the text, so keep surrounding spaces outside.
  const lead = /^\s*/.exec(text)![0];
  const trail = /\s*$/.exec(text)![0];
  let core = text.slice(lead.length, text.length - trail.length);
  if (core === "") return text;
  if (format & FORMAT_CODE) {
    const fence = core.includes("`") ? "``" : "`";
    core = `${fence}${core.startsWith("`") || core.endsWith("`") ? ` ${core} ` : core}${fence}`;
  }
  if (format & FORMAT_BOLD && format & FORMAT_ITALIC) core = `***${core}***`;
  else if (format & FORMAT_BOLD) core = `**${core}**`;
  else if (format & FORMAT_ITALIC) core = `*${core}*`;
  if (format & FORMAT_STRIKE) core = `~~${core}~~`;
  if (format & FORMAT_UNDERLINE) core = `<u>${core}</u>`;
  if (format & FORMAT_SUB) core = `<sub>${core}</sub>`;
  if (format & FORMAT_SUP) core = `<sup>${core}</sup>`;
  if (format & FORMAT_HIGHLIGHT) core = `<mark>${core}</mark>`;
  return lead + core + trail;
}

function linkTarget(url: string): string {
  return /[\s()<>]/.test(url) ? `<${url.replace(/>/g, "%3E")}>` : url;
}

function inline(nodes: LexNode[], inTable = false): string {
  // Merge neighbouring runs that share a format so we emit **ab**, not **a****b**.
  const parts: string[] = [];
  let runText = "";
  let runFormat = 0;
  const flush = (): void => {
    if (runText !== "")
      parts.push(wrapInline(runFormat & FORMAT_CODE ? runText : escapeText(runText, inTable), runFormat));
    runText = "";
  };
  for (const node of nodes) {
    if (node.type === "text") {
      const format = textFormat(node);
      if (runText !== "" && format !== runFormat) flush();
      runFormat = format;
      runText += node.text ?? "";
    } else if (node.type === "linebreak") {
      flush();
      parts.push(inTable ? "<br>" : "\\\n");
    } else if (node.type === "image") {
      flush();
      const src = (node as LexNode & { src?: string }).src ?? "";
      const alt = ((node as LexNode & { altText?: string }).altText ?? "").replace(/[[\]\n]/g, " ");
      if (src) parts.push(`![${alt}](${src})`);
    } else if (node.type === "link" || node.type === "autolink") {
      flush();
      const label = inline(node.children ?? [], inTable);
      parts.push(node.url ? `[${label || escapeText(node.url)}](${linkTarget(node.url)})` : label);
    } else {
      flush();
      parts.push(inline(node.children ?? [], inTable));
    }
  }
  flush();
  return parts.join("");
}

function indentLines(text: string, prefix: string, firstPrefix = prefix): string {
  return text
    .split("\n")
    .map((line, i) => (line === "" ? line.trimEnd() : (i === 0 ? firstPrefix : prefix) + line))
    .join("\n");
}

function listToMarkdown(list: LexNode): string {
  const lines: string[] = [];
  let number = typeof list.start === "number" ? list.start : 1;
  for (const item of list.children ?? []) {
    if (item.type !== "listitem") continue;
    const nested = (item.children ?? []).filter((c) => c.type === "list");
    const own = (item.children ?? []).filter((c) => c.type !== "list");
    let marker: string;
    const isWrapper = own.length === 0 && nested.length > 0;
    if (isWrapper) marker = "";
    else if (list.listType === "number") marker = `${number++}. `;
    else if (list.listType === "check") marker = item.checked ? "- [x] " : "- [ ] ";
    else marker = "- ";
    const pad = " ".repeat(list.listType === "number" ? marker.length : 2);
    // Lexical stores a nested list inside its own marker-less list item that
    // follows the parent item; fold it under the previous bullet instead.
    if (own.length === 0 && nested.length > 0 && lines.length > 0) {
      for (const sub of nested) lines.push(indentLines(listToMarkdown(sub), "  "));
      continue;
    }
    lines.push(indentLines(escapeLineStart(inline(own)), pad, marker));
    for (const sub of nested) lines.push(indentLines(listToMarkdown(sub), pad));
  }
  return lines.join("\n");
}

function tableToMarkdown(table: LexNode): string {
  const rows = (table.children ?? []).filter((r) => r.type === "tablerow");
  if (rows.length === 0) return "";
  const cells = rows.map((row) =>
    (row.children ?? [])
      .filter((c) => c.type === "tablecell")
      .map((cell) => {
        const paras = (cell.children ?? []).map((p) => inline(p.children ?? [p], true)).filter((t) => t !== "");
        return paras.join("<br>");
      }),
  );
  const width = Math.max(...cells.map((r) => r.length));
  const pad = (r: string[]): string[] => [...r, ...Array(width - r.length).fill("")];
  const line = (r: string[]): string => `| ${pad(r).join(" | ")} |`;
  return [line(cells[0]), `| ${Array(width).fill("---").join(" | ")} |`, ...cells.slice(1).map(line)].join("\n");
}

function codeToMarkdown(node: LexNode): string {
  const code = plainText(node);
  let fence = "```";
  while (code.includes(fence)) fence += "`";
  return `${fence}${node.language ?? ""}\n${code}\n${fence}`;
}

function block(node: LexNode): string | null {
  switch (node.type) {
    case "paragraph": {
      const text = inline(node.children ?? []);
      if (text.trim() === "") return null;
      const lines = text.split("\n");
      lines[0] = escapeLineStart(lines[0]);
      const indent = node.indent ? "&emsp;".repeat(node.indent) : "";
      return indent + lines.join("\n");
    }
    case "heading": {
      const level = Math.min(6, Math.max(1, Number(/h(\d)/.exec(node.tag ?? "h1")?.[1] ?? 1)));
      return `${"#".repeat(level)} ${inline(node.children ?? []).replace(/\n/g, " ")}`;
    }
    case "quote":
      return indentLines(inline(node.children ?? []), "> ", "> ");
    case "list":
      return listToMarkdown(node);
    case "code":
      return codeToMarkdown(node);
    case "table":
      return tableToMarkdown(node);
    case "diagram":
      return `\`\`\`${DIAGRAM_FENCE}\n${JSON.stringify(node.data)}\n\`\`\``;
    case "ad-banner":
      return adBannerToMarkdown(node);
    case "privateblock":
      return privateToMarkdown(node);
    default:
      return null;
  }
}

/** `:::private` fence around the node's blocks; the fence is longer than any ::: run inside. */
function privateToMarkdown(node: LexNode): string | null {
  const body = (node.children ?? [])
    .map(block)
    .filter((b): b is string => b !== null)
    .join("\n\n");
  if (body === "") return null;
  let longest = 2;
  for (const line of body.split("\n")) longest = Math.max(longest, /^\s*(:*)/.exec(line)![1].length);
  const fence = ":".repeat(longest + 1);
  return `${fence}private\n${body}\n${fence}`;
}

export function lexicalToMarkdown(json: string): string {
  const root = parseDocument(json);
  const blocks = (root.children ?? []).map(block).filter((b): b is string => b !== null);
  return blocks.join("\n\n") + "\n";
}

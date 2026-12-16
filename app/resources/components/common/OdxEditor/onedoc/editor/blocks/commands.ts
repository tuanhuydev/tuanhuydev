import type { LexicalEditor } from "lexical";
import { INSERT_CHECK_LIST_COMMAND, INSERT_ORDERED_LIST_COMMAND, INSERT_UNORDERED_LIST_COMMAND } from "@lexical/list";
import {
  CheckSquare,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Link as LinkIcon,
  List,
  ListOrdered,
  Megaphone,
  Minus,
  Network,
  Pilcrow,
  Quote,
  Table as TableIcon,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { DIAGRAM_TEMPLATES } from "../diagram/DiagramNode";
import { INSERT_HORIZONTAL_RULE_COMMAND } from "@lexical/react/LexicalHorizontalRuleNode";
import type { BlockType } from "../EditorChromeContext";
import { applyBlockType, insertDiagram, insertTable } from "../toolbar/formatActions";

/** Things a '/' command may need from the surrounding UI (file picker, link dialog). */
export interface SlashContext {
  editor: LexicalEditor;
  pickImage: () => void;
  openLink: () => void;
  openMermaid: () => void;
  openAdBanner: () => void;
}

export interface SlashCommand {
  id: string;
  title: string;
  description: string;
  keywords: string[];
  icon: LucideIcon;
  run: (ctx: SlashContext) => void;
}

const block = (
  type: BlockType,
  title: string,
  description: string,
  icon: LucideIcon,
  keywords: string[],
): SlashCommand => ({
  id: type,
  title,
  description,
  icon,
  keywords,
  run: ({ editor }) => applyBlockType(editor, type),
});

// One entry per action the classic toolbar offers (block type, lists, table, image, diagram,
// link, private), so the '/' menu is a full replacement for it in the block view.
export const SLASH_COMMANDS: SlashCommand[] = [
  block("paragraph", "Text", "Plain paragraph", Pilcrow, ["paragraph", "normal", "p"]),
  block("h1", "Heading 1", "Big section heading", Heading1, ["h1", "title", "heading"]),
  block("h2", "Heading 2", "Medium section heading", Heading2, ["h2", "heading"]),
  block("h3", "Heading 3", "Small section heading", Heading3, ["h3", "heading"]),
  block("h4", "Heading 4", "Heading level 4", Heading3, ["h4", "heading"]),
  block("h5", "Heading 5", "Heading level 5", Heading3, ["h5", "heading"]),
  block("h6", "Heading 6", "Heading level 6", Heading3, ["h6", "heading"]),
  block("quote", "Quote", "Capture a quote", Quote, ["blockquote", "cite"]),
  block("code", "Code block", "Monospaced code", Code, ["snippet", "pre"]),
  {
    id: "bullet",
    title: "Bulleted list",
    description: "Simple bullet list",
    icon: List,
    keywords: ["ul", "unordered", "bullets"],
    run: ({ editor }) => editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined),
  },
  {
    id: "number",
    title: "Numbered list",
    description: "List with numbering",
    icon: ListOrdered,
    keywords: ["ol", "ordered", "numbers"],
    run: ({ editor }) => editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined),
  },
  {
    id: "check",
    title: "Checklist",
    description: "Track tasks with checkboxes",
    icon: CheckSquare,
    keywords: ["todo", "task", "checkbox"],
    run: ({ editor }) => editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined),
  },
  {
    id: "table",
    title: "Table",
    description: "3 × 3 table",
    icon: TableIcon,
    keywords: ["grid", "rows", "columns"],
    run: ({ editor }) => insertTable(editor),
  },
  {
    id: "image",
    title: "Image",
    description: "Upload a picture",
    icon: ImageIcon,
    keywords: ["picture", "photo", "upload"],
    run: ({ pickImage }) => pickImage(),
  },
  ...DIAGRAM_TEMPLATES.map(
    (template): SlashCommand => ({
      id: `diagram-${template.id}`,
      title: `Diagram: ${template.label}`,
      description: "Insert a diagram",
      icon: Workflow,
      keywords: ["diagram", "flow", "chart", "graph", template.id],
      run: ({ editor }) => insertDiagram(editor, template.id),
    }),
  ),
  {
    id: "link",
    title: "Link",
    description: "Insert a link",
    icon: LinkIcon,
    keywords: ["url", "href", "anchor"],
    run: ({ openLink }) => openLink(),
  },
  {
    id: "divider",
    title: "Divider",
    description: "Horizontal rule",
    icon: Minus,
    keywords: ["hr", "rule", "separator"],
    run: ({ editor }) => editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined),
  },
  {
    id: "mermaid",
    title: "Mermaid diagram",
    description: "Diagram from Mermaid code",
    icon: Network,
    keywords: ["diagram", "flow", "sequence"],
    run: ({ openMermaid }) => openMermaid(),
  },
  {
    id: "ad-banner",
    title: "Ad banner",
    description: "Sponsored card",
    icon: Megaphone,
    keywords: ["ads", "sponsor", "promo"],
    run: ({ openAdBanner }) => openAdBanner(),
  },
];

/** Commands matching `query` (title or keyword prefix/substring), best matches first. */
export function filterSlashCommands(query: string): SlashCommand[] {
  const q = query.trim().toLowerCase();
  if (!q) return SLASH_COMMANDS;
  const rank = (cmd: SlashCommand): number => {
    const title = cmd.title.toLowerCase();
    if (title.startsWith(q)) return 0;
    if (cmd.keywords.some((k) => k.startsWith(q))) return 1;
    if (title.includes(q)) return 2;
    if (cmd.keywords.some((k) => k.includes(q))) return 3;
    return -1;
  };
  return SLASH_COMMANDS.map((cmd) => ({ cmd, r: rank(cmd) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r)
    .map((x) => x.cmd);
}

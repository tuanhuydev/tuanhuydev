import { useEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $createLineBreakNode,
  $createParagraphNode,
  $createTextNode,
  $getSelection,
  $isRangeSelection,
  $isElementNode,
  COMMAND_PRIORITY_CRITICAL,
  COMMAND_PRIORITY_HIGH,
  COMMAND_PRIORITY_LOW,
  COPY_COMMAND,
  CUT_COMMAND,
  PASTE_COMMAND,
  createCommand,
  type LexicalEditor,
  type LexicalNode,
  type SerializedLexicalNode,
} from "lexical";
import {
  $getTableCellNodeFromLexicalNode,
  $getTableNodeFromLexicalNodeOrThrow,
  $isTableCellNode,
  $isTableSelection,
} from "@lexical/table";
import { segmentMarkdown } from "../../shared/privacy/filter";
import { lexicalToMarkdown } from "../../formats/toMarkdown";
import {
  $createPrivateBlockNode,
  $findPrivateBlock,
  $selectionTouchesPrivate,
  $togglePrivate,
} from "./PrivateBlockNode";

export const TOGGLE_PRIVATE_COMMAND = createCommand<void>("TOGGLE_PRIVATE");

interface Serialized {
  type: string;
  children?: Serialized[];
  [key: string]: unknown;
}

const BLOCK_TYPES = new Set(["paragraph", "heading", "quote", "code", "list", "table", "diagram", "privateblock"]);
// Fragments that cannot stand alone as top-level content (a half-selected list or table).
const FRAGMENT_TYPES = new Set(["listitem", "tablerow", "tablecell"]);

const privateNode = (children: Serialized[]): Serialized => ({
  type: "privateblock",
  version: 1,
  direction: null,
  format: "",
  indent: 0,
  children,
});

const paragraphOf = (children: Serialized[]): Serialized => ({
  type: "paragraph",
  version: 1,
  direction: null,
  format: "",
  indent: 0,
  textFormat: 0,
  textStyle: "",
  children,
});

function unwrapPrivate(nodes: Serialized[]): Serialized[] {
  return nodes.flatMap((node) => (node.type === "privateblock" ? unwrapPrivate(node.children ?? []) : [node]));
}

/** Puts the whole payload in one private block (inline runs become paragraphs). */
function wrapAllPrivate(nodes: Serialized[], selectedText: string): Serialized[] {
  const flat = unwrapPrivate(nodes);
  if (flat.some((node) => FRAGMENT_TYPES.has(node.type))) {
    return [
      privateNode([
        paragraphOf(
          selectedText === ""
            ? []
            : [
                {
                  type: "text",
                  version: 1,
                  text: selectedText,
                  format: 0,
                  detail: 0,
                  mode: "normal",
                  style: "",
                },
              ],
        ),
      ]),
    ];
  }
  const blocks: Serialized[] = [];
  let run: Serialized[] = [];
  const flush = (): void => {
    if (run.length > 0) blocks.push(paragraphOf(run));
    run = [];
  };
  for (const node of flat) {
    if (BLOCK_TYPES.has(node.type)) {
      flush();
      blocks.push(node);
    } else {
      run.push(node);
    }
  }
  flush();
  return [privateNode(blocks)];
}

/**
 * Lexical drops the ancestors of a partly selected block from the clipboard payload, so
 * text copied out of the middle of a private paragraph would come back as ordinary text.
 * Put the private label back. Fail closed: when the payload cannot be trusted to carry
 * every private block it touches, the whole payload becomes one private block.
 */
function labelPayload(
  data: DataTransfer,
  touchedPrivateBlocks: number,
  entirelyPrivate: boolean,
  selectedText: string,
): void {
  let payload: { nodes: Serialized[] } & Record<string, unknown>;
  try {
    payload = JSON.parse(data.getData("application/x-lexical-editor"));
    if (!Array.isArray(payload.nodes)) throw new Error("no nodes");
  } catch {
    return; // nothing for Lexical to paste; text/plain still carries the fence
  }
  const carried = payload.nodes.filter((node) => node.type === "privateblock").length;
  if (!entirelyPrivate && carried >= touchedPrivateBlocks) return;
  data.setData(
    "application/x-lexical-editor",
    JSON.stringify({ ...payload, nodes: wrapAllPrivate(payload.nodes, selectedText) }),
  );
}

function fenced(text: string): string {
  let longest = 2;
  for (const line of text.split("\n")) longest = Math.max(longest, /^\s*(:*)/.exec(line)![1].length);
  const fence = ":".repeat(longest + 1);
  return `${fence}private\n${text}\n${fence}`;
}

/**
 * text/plain for a copy that touches a private block: the selection as markdown with
 * the private parts in `:::private` fences. Built from Lexical's own clipboard payload;
 * if that is missing or yields no fence, the whole selection is labelled private
 * (over-labelling is the safe direction).
 */
function privatePlainText(data: DataTransfer, selectedText: string): string {
  try {
    const payload = JSON.parse(data.getData("application/x-lexical-editor")) as { nodes: unknown[] };
    const root = {
      type: "root",
      version: 1,
      direction: null,
      format: "",
      indent: 0,
      children: payload.nodes,
    };
    const markdown = lexicalToMarkdown(JSON.stringify({ root })).trim();
    if (/^:{3,}private\b/m.test(markdown)) return markdown;
  } catch {
    // fall through to the fail-closed text
  }
  return fenced(selectedText);
}

function $paragraphsFrom(text: string): LexicalNode[] {
  return text
    .split(/\n{2,}/)
    .filter((chunk) => chunk.trim() !== "")
    .map((chunk) => {
      const paragraph = $createParagraphNode();
      chunk.split("\n").forEach((line, index) => {
        if (index > 0) paragraph.append($createLineBreakNode());
        if (line !== "") paragraph.append($createTextNode(line));
      });
      return paragraph;
    });
}

function $serialize(node: LexicalNode): SerializedLexicalNode {
  const json = node.exportJSON() as SerializedLexicalNode & { children?: SerializedLexicalNode[] };
  if ($isElementNode(node)) json.children = node.getChildren().map($serialize);
  return json;
}

/**
 * A range of table cells inside a private block. Lexical's own copy of a cell range does
 * not reach the clipboard event in time for the listener below, so write the payload here
 * (the selected cells, in a private block) and the fenced text with it.
 */
function copyPrivateCells(editor: LexicalEditor, event: ClipboardEvent | KeyboardEvent | null, cut: boolean): boolean {
  const selection = $getSelection();
  if (!$isTableSelection(selection) || !$selectionTouchesPrivate(selection)) return false;
  const data = event && "clipboardData" in event ? event.clipboardData : null;
  if (!data) return false;
  const cells = new Set(
    selection
      .getNodes()
      .filter($isTableCellNode)
      .map((cell) => cell.getKey()),
  );
  const first = selection.getNodes().find($isTableCellNode);
  if (!first || cells.size === 0) return false;
  const table = $getTableNodeFromLexicalNodeOrThrow(first);
  const rows = table
    .getChildren()
    .filter($isElementNode)
    .map((row) => ({
      ...row.exportJSON(),
      children: row
        .getChildren()
        .filter((cell) => cells.has(cell.getKey()))
        .map($serialize),
    }))
    .filter((row) => row.children.length > 0);
  const nodes = [privateNode([{ ...table.exportJSON(), children: rows } as unknown as Serialized])];
  const payload = JSON.stringify({ namespace: editor._config.namespace, nodes });
  event?.preventDefault();
  data.setData("application/x-lexical-editor", payload);
  data.setData("text/plain", privatePlainText(data, selection.getTextContent()));
  if (cut) {
    for (const cell of selection.getNodes().filter($isTableCellNode)) {
      cell.clear();
      cell.append($createParagraphNode());
    }
  }
  return true;
}

/** Toggle command, and the clipboard rules that keep a private block private. */
export default function PrivateBlockPlugin(): null {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    const offs: Array<() => void> = [];

    offs.push(editor.registerCommand(TOGGLE_PRIVATE_COMMAND, () => $togglePrivate(), COMMAND_PRIORITY_LOW));

    offs.push(
      editor.registerCommand(
        COPY_COMMAND,
        (event) => copyPrivateCells(editor, event, false),
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerCommand(CUT_COMMAND, (event) => copyPrivateCells(editor, event, true), COMMAND_PRIORITY_CRITICAL),
    );

    // Copy / cut: Lexical (and ClipboardPlugin) write the payload first; this runs after
    // them on the same event and replaces text/plain, so another app gets the fences.
    const onCopyOrCut = (event: ClipboardEvent): void => {
      const data = event.clipboardData;
      if (!data) return;
      let selectedText: string | null = null;
      let touched = 0;
      let entirelyPrivate = false;
      // Committed state: a cut's removal is still pending here, so the selection is intact.
      editor.getEditorState().read(() => {
        const selection = $getSelection();
        if (!$selectionTouchesPrivate(selection)) return;
        selectedText = selection?.getTextContent() ?? "";
        const nodes = selection?.getNodes() ?? [];
        touched = new Set(nodes.map((n) => $findPrivateBlock(n)?.getKey()).filter(Boolean)).size;
        entirelyPrivate = nodes.every((n) => $findPrivateBlock(n) !== null);
      });
      if (selectedText === null) return;
      labelPayload(data, touched, entirelyPrivate, selectedText);
      data.setData("text/plain", privatePlainText(data, selectedText));
    };
    offs.push(
      editor.registerRootListener((root, prev) => {
        for (const type of ["copy", "cut"] as const) {
          prev?.removeEventListener(type, onCopyOrCut);
          root?.addEventListener(type, onCopyOrCut);
        }
      }),
    );

    // Paste: plain text carrying a :::private fence becomes a private block.
    offs.push(
      editor.registerCommand(
        PASTE_COMMAND,
        (event) => {
          if (!(event instanceof ClipboardEvent) || !event.clipboardData) return false;
          const data = event.clipboardData;
          if (data.getData("application/x-lexical-editor")) return false;
          const segments = segmentMarkdown(data.getData("text/plain"));
          if (!segments.some((s) => s.kind === "private")) return false;
          const selection = $getSelection();
          if (!$isRangeSelection(selection)) return false;
          // Block nodes cannot go into a table cell: paste as literal text there.
          if ($getTableCellNodeFromLexicalNode(selection.anchor.getNode())) return false;
          const insidePrivate = $findPrivateBlock(selection.anchor.getNode()) !== null;
          const nodes: LexicalNode[] = [];
          for (const segment of segments) {
            const paragraphs = $paragraphsFrom(segment.text);
            if (segment.kind === "private" && !insidePrivate && paragraphs.length > 0) {
              const block = $createPrivateBlockNode();
              block.append(...paragraphs);
              nodes.push(block);
            } else {
              nodes.push(...paragraphs);
            }
          }
          if (nodes.length === 0) return false;
          event.preventDefault();
          selection.insertNodes(nodes);
          return true;
        },
        COMMAND_PRIORITY_HIGH,
      ),
    );

    return () => offs.forEach((off) => off());
  }, [editor]);

  return null;
}

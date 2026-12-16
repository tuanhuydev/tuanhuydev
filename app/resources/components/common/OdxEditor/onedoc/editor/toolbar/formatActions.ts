import { $createParagraphNode, $getSelection, $isRangeSelection, type LexicalEditor } from "lexical";
import { $setBlocksType, $patchStyleText } from "@lexical/selection";
import { $createHeadingNode, $createQuoteNode, type HeadingTagType } from "@lexical/rich-text";
import { $createCodeNode } from "@lexical/code";
import { INSERT_TABLE_COMMAND } from "@lexical/table";
import { $createDiagramNode, DIAGRAM_TEMPLATES } from "../diagram/DiagramNode";
import type { BlockType } from "../EditorChromeContext";
import { $applyFill } from "./fill";

// Editor actions shared by the classic toolbar and the block view ('/' menu, selection bubble),
// so both surfaces behave identically.

export type DiagramTemplateId = (typeof DIAGRAM_TEMPLATES)[number]["id"];

export function applyBlockType(editor: LexicalEditor, type: BlockType): void {
  editor.update(() => {
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) return;

    if (type === "paragraph") {
      $setBlocksType(selection, () => $createParagraphNode());
    } else if (/^h[1-6]$/.test(type)) {
      $setBlocksType(selection, () => $createHeadingNode(type as HeadingTagType));
    } else if (type === "quote") {
      $setBlocksType(selection, () => $createQuoteNode());
    } else if (type === "code") {
      $setBlocksType(selection, () => $createCodeNode());
    }
  });
}

export function insertTable(editor: LexicalEditor): void {
  editor.dispatchCommand(INSERT_TABLE_COMMAND, { columns: "3", rows: "3", includeHeaders: false });
}

export function insertDiagram(editor: LexicalEditor, templateId: DiagramTemplateId): void {
  const template = DIAGRAM_TEMPLATES.find((t) => t.id === templateId) ?? DIAGRAM_TEMPLATES[0];
  editor.update(() => {
    const selection = $getSelection();
    if ($isRangeSelection(selection)) {
      selection.insertNodes([$createDiagramNode(template.build())]);
    }
  });
}

export function applyFontFamily(editor: LexicalEditor, value: string): void {
  editor.update(() => {
    const selection = $getSelection();
    if ($isRangeSelection(selection)) $patchStyleText(selection, { "font-family": value });
  });
}

export function applyFontSize(editor: LexicalEditor, pt: number): void {
  const clamped = Math.min(72, Math.max(6, pt));
  editor.update(() => {
    const selection = $getSelection();
    if ($isRangeSelection(selection)) $patchStyleText(selection, { "font-size": `${clamped}pt` });
  });
}

export function applyTextColor(editor: LexicalEditor, color: string): void {
  editor.update(() => {
    const selection = $getSelection();
    if ($isRangeSelection(selection)) {
      $patchStyleText(selection, { color: color === "default" ? null : color });
    }
  });
}

export function applyFillColor(editor: LexicalEditor, color: string): void {
  editor.update(() => {
    $applyFill($getSelection(), color === "transparent" ? null : color);
  });
}

export function clearFormatting(editor: LexicalEditor): void {
  editor.update(() => {
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) return;
    for (const node of selection.getNodes()) {
      if ("setFormat" in node && typeof (node as { setFormat?: unknown }).setFormat === "function") {
        (node as unknown as { setFormat: (format: number) => void }).setFormat(0);
      }
      if ("setStyle" in node && typeof (node as { setStyle?: unknown }).setStyle === "function") {
        (node as unknown as { setStyle: (style: string) => void }).setStyle("");
      }
    }
  });
}

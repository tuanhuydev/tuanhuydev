import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $getSelection,
  $isRangeSelection,
  $getRoot,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  type LexicalNode,
} from "lexical";
import { $isHeadingNode, $isQuoteNode } from "@lexical/rich-text";
import { $isListNode, ListNode } from "@lexical/list";
import { $isLinkNode, LinkNode } from "@lexical/link";
import { $isCodeNode } from "@lexical/code";
import { mergeRegister, $getNearestNodeOfType } from "@lexical/utils";
import { $getSelectionStyleValueForProperty } from "@lexical/selection";
import { $getTableCellNodeFromLexicalNode } from "@lexical/table";
import type { ElementFormatType } from "lexical";
import { $getFill } from "./toolbar/fill";
import { $privateState, type PrivateState } from "./private/PrivateBlockNode";

export type BlockType =
  | "paragraph"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "quote"
  | "code"
  | "bullet"
  | "number"
  | "check";

export interface HeadingOutlineItem {
  key: string;
  text: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
}

interface TextFormatState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  code: boolean;
  link: boolean;
}

interface EditorChromeState {
  blockType: BlockType;
  format: TextFormatState;
  fontFamily: string;
  fontSize: string;
  elementFormat: ElementFormatType;
  canUndo: boolean;
  canRedo: boolean;
  wordCount: number;
  charCount: number;
  outline: HeadingOutlineItem[];
  isInTable: boolean;
  /** Whether the selected top-level block(s) are private; 'disabled' when nothing can be wrapped. */
  privateState: PrivateState;
  /** Colour of the selected text ('' = theme default). */
  textColor: string;
  /** Highlight of the selected text, or the background of the selected cell(s) ('' = none). */
  fillColor: string;
}

const defaultState: EditorChromeState = {
  blockType: "paragraph",
  format: {
    bold: false,
    italic: false,
    underline: false,
    strikethrough: false,
    code: false,
    link: false,
  },
  fontFamily: "Arial",
  fontSize: "11pt",
  elementFormat: "left",
  canUndo: false,
  canRedo: false,
  wordCount: 0,
  charCount: 0,
  outline: [],
  isInTable: false,
  privateState: "disabled",
  textColor: "",
  fillColor: "",
};

// Word/char count and the heading outline both require reading the full document
// (root.getTextContent() + a scan of every top-level child), which is O(document size).
// On a large document that cost is tens to hundreds of milliseconds — fine as an
// idle recompute, but bad if it ran synchronously on every keystroke. So it's
// debounced here; everything else (selection-dependent formatting state) still
// updates immediately so the toolbar feels instant.
const DOCUMENT_STATS_DEBOUNCE_MS = 200;

const EditorChromeContext = createContext<EditorChromeState>(defaultState);

export function useEditorChrome(): EditorChromeState {
  return useContext(EditorChromeContext);
}

/** Default text size (pt) of each block style — matches Google Docs' built-in styles. */
const BLOCK_DEFAULT_PT: Partial<Record<BlockType, number>> = { h1: 20, h2: 16, h3: 14, h4: 12, h5: 11, h6: 11 };

function getBlockType(node: LexicalNode): BlockType {
  const element = node.getKey() === "root" ? node : node.getTopLevelElementOrThrow();

  if ($isHeadingNode(element)) {
    const tag = element.getTag();
    return tag;
  }
  if ($isQuoteNode(element)) return "quote";
  if ($isCodeNode(element)) return "code";

  const parentList = $getNearestNodeOfType(node, ListNode);
  if (parentList && $isListNode(parentList)) {
    const listType = parentList.getListType();
    if (listType === "number") return "number";
    if (listType === "check") return "check";
    return "bullet";
  }

  return "paragraph";
}

function countWordsAndChars(text: string): { words: number; chars: number } {
  const trimmed = text.trim();
  const words = trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
  return { words, chars: text.replace(/\n/g, "").length };
}

function computeOutline(): HeadingOutlineItem[] {
  const items: HeadingOutlineItem[] = [];
  const root = $getRoot();
  for (const child of root.getChildren()) {
    if ($isHeadingNode(child)) {
      const tag = child.getTag();
      const level = Number(tag.slice(1)) as HeadingOutlineItem["level"];
      items.push({ key: child.getKey(), text: child.getTextContent(), level });
    }
  }
  return items;
}

export function EditorChromeProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [editor] = useLexicalComposerContext();
  const [state, setState] = useState<EditorChromeState>(defaultState);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function updateSelectionState(): void {
      editor.getEditorState().read(() => {
        const selection = $getSelection();
        const privateState = $privateState(selection);
        if (!$isRangeSelection(selection)) {
          const fillColor = $getFill(selection).color;
          setState((prev) =>
            prev.fillColor === fillColor && prev.privateState === privateState
              ? prev
              : { ...prev, fillColor, privateState },
          );
          return;
        }

        const anchorNode = selection.anchor.getNode();
        const blockType = getBlockType(anchorNode);
        const linkParent = $getNearestNodeOfType(anchorNode, LinkNode);
        const fontFamily = $getSelectionStyleValueForProperty(selection, "font-family", "Arial");
        // No explicit size on the text: show the size its block style gives it (Google Docs does the same).
        const fontSize =
          $getSelectionStyleValueForProperty(selection, "font-size", "") || `${BLOCK_DEFAULT_PT[blockType] ?? 11}pt`;
        const topElement = anchorNode.getKey() === "root" ? null : anchorNode.getTopLevelElement();
        const elementFormat = (topElement?.getFormatType() || "left") as ElementFormatType;
        const isInTable = $getTableCellNodeFromLexicalNode(anchorNode) !== null;

        const textColor = $getSelectionStyleValueForProperty(selection, "color", "");
        const fillColor = $getFill(selection).color;
        const link = linkParent !== null || $isLinkNode(anchorNode);

        const format = {
          bold: selection.hasFormat("bold"),
          italic: selection.hasFormat("italic"),
          underline: selection.hasFormat("underline"),
          strikethrough: selection.hasFormat("strikethrough"),
          code: selection.hasFormat("code"),
          link,
        };

        // Update listeners fire on every edit; skip the re-render when nothing in the toolbar changed.
        setState((prev) => {
          const same =
            prev.blockType === blockType &&
            prev.fontFamily === fontFamily &&
            prev.fontSize === fontSize &&
            prev.elementFormat === elementFormat &&
            prev.isInTable === isInTable &&
            prev.privateState === privateState &&
            prev.textColor === textColor &&
            prev.fillColor === fillColor &&
            (Object.keys(format) as Array<keyof typeof format>).every((key) => prev.format[key] === format[key]);
          if (same) return prev;
          return {
            ...prev,
            blockType,
            fontFamily,
            fontSize,
            elementFormat,
            isInTable,
            privateState,
            textColor,
            fillColor,
            format,
          };
        });
      });
    }

    function updateDocumentStats(): void {
      editor.getEditorState().read(() => {
        const root = $getRoot();
        const fullText = root.getTextContent();
        const { words, chars } = countWordsAndChars(fullText);
        const outline = computeOutline();
        setState((prev) => ({ ...prev, wordCount: words, charCount: chars, outline }));
      });
    }

    function scheduleDocumentStats(): void {
      if (debounceTimer.current !== null) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => {
        debounceTimer.current = null;
        updateDocumentStats();
      }, DOCUMENT_STATS_DEBOUNCE_MS);
    }

    // Compute both immediately once on mount so the UI isn't blank/stale at first paint.
    updateSelectionState();
    updateDocumentStats();

    return mergeRegister(
      editor.registerUpdateListener(() => {
        updateSelectionState();
        scheduleDocumentStats();
      }),
      editor.registerCommand(
        CAN_UNDO_COMMAND,
        (payload: boolean) => {
          setState((prev) => ({ ...prev, canUndo: payload }));
          return false;
        },
        1,
      ),
      editor.registerCommand(
        CAN_REDO_COMMAND,
        (payload: boolean) => {
          setState((prev) => ({ ...prev, canRedo: payload }));
          return false;
        },
        1,
      ),
    );
  }, [editor]);

  useEffect(() => {
    return () => {
      if (debounceTimer.current !== null) clearTimeout(debounceTimer.current);
    };
  }, []);

  const value = useMemo(() => state, [state]);

  return <EditorChromeContext.Provider value={value}>{children}</EditorChromeContext.Provider>;
}

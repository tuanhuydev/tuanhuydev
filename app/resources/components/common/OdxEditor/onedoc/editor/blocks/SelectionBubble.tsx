import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $getSelection,
  $isRangeSelection,
  FORMAT_ELEMENT_COMMAND,
  FORMAT_TEXT_COMMAND,
  type ElementFormatType,
} from "lexical";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Italic,
  Link as LinkIcon,
  Minus,
  MoreHorizontal,
  Plus,
  RemoveFormatting,
  Strikethrough,
  Underline,
} from "lucide-react";
import { useEditorChrome, type BlockType } from "../EditorChromeContext";
import { useBlocksHost } from "./host";
import { FILL_COLORS, TEXT_COLORS } from "./palette";
import { ObButton, ObColorPopover, ObDropdown } from "./ui";
import {
  applyBlockType,
  applyFillColor,
  applyFontFamily,
  applyFontSize,
  applyTextColor,
  clearFormatting,
} from "../toolbar/formatActions";
import { useLinkDialog } from "../toolbar/useLinkDialog";

const BLOCK_OPTIONS = [
  { value: "paragraph", label: "Normal text" },
  { value: "h1", label: "Heading 1" },
  { value: "h2", label: "Heading 2" },
  { value: "h3", label: "Heading 3" },
  { value: "h4", label: "Heading 4" },
  { value: "h5", label: "Heading 5" },
  { value: "h6", label: "Heading 6" },
  { value: "quote", label: "Quote" },
  { value: "code", label: "Code block" },
];

/** Font sizes are shown in points (older documents stored px). */
function sizeInPt(value: string): number {
  const n = parseFloat(value);
  if (!Number.isFinite(n)) return 11;
  return Math.round(/px\s*$/.test(value) ? n * 0.75 : n);
}

const FALLBACK_FONTS = ["Arial", "Helvetica", "Times New Roman", "Georgia", "Courier New", "Verdana"];

interface Anchor {
  top: number;
  left: number;
}

/**
 * Floating format bar over a text selection: the block view's replacement for the toolbar's
 * inline controls. Everything it does goes through the same actions as the classic toolbar.
 */
export default function SelectionBubble(): React.JSX.Element | null {
  const [editor] = useLexicalComposerContext();
  const { blockType, format, fontFamily, fontSize, elementFormat, textColor, fillColor } = useEditorChrome();
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [more, setMore] = useState(false);
  const [fonts, setFonts] = useState<string[]>(FALLBACK_FONTS);
  const pointerDown = useRef(false);
  const bubble = useRef<HTMLDivElement>(null);
  const { openLinkDialog, linkDialogElement } = useLinkDialog(editor);
  const { getSystemFonts } = useBlocksHost();

  const measure = useCallback(() => {
    if (pointerDown.current) return;
    const hasText = editor.getEditorState().read(() => {
      const selection = $getSelection();
      return $isRangeSelection(selection) && !selection.isCollapsed() && selection.getTextContent() !== "";
    });
    const domSelection = window.getSelection();
    const root = editor.getRootElement();
    if (!hasText || !domSelection || domSelection.rangeCount === 0 || !root?.contains(domSelection.anchorNode)) {
      setAnchor(null);
      setMore(false);
      return;
    }
    const rect = domSelection.getRangeAt(0).getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setAnchor(null);
      return;
    }
    setAnchor({ top: rect.top, left: rect.left + rect.width / 2 });
  }, [editor]);

  useEffect(() => {
    const onDown = (event: PointerEvent): void => {
      if (bubble.current?.contains(event.target as Node)) return;
      pointerDown.current = true;
    };
    const onUp = (): void => {
      if (!pointerDown.current) return;
      pointerDown.current = false;
      measure();
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("pointerup", onUp, true);
    document.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    const off = editor.registerUpdateListener(measure);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
      off();
    };
  }, [editor, measure]);

  useEffect(() => {
    if (!more || !getSystemFonts) return;
    let cancelled = false;
    getSystemFonts()
      .then((list) => {
        if (!cancelled && list.length > 0) setFonts(list);
      })
      .catch(() => {
        // keep the fallback list
      });
    return () => {
      cancelled = true;
    };
  }, [more, getSystemFonts]);

  const align = (value: ElementFormatType): void => {
    editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, value);
  };

  return (
    <>
      {anchor &&
        createPortal(
          <div
            ref={bubble}
            className="ob-bubble"
            role="toolbar"
            aria-label="Format selection"
            style={{ top: anchor.top, left: anchor.left }}>
            <div className="ob-bubble-row">
              <ObDropdown
                ariaLabel="Block type"
                value={
                  blockType === "bullet" || blockType === "number" || blockType === "check" ? "paragraph" : blockType
                }
                options={BLOCK_OPTIONS}
                onChange={(v) => applyBlockType(editor, v as BlockType)}
                width={130}
              />
              <ObButton
                label="Bold"
                active={format.bold}
                onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "bold")}>
                <Bold size={16} strokeWidth={2} />
              </ObButton>
              <ObButton
                label="Italic"
                active={format.italic}
                onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "italic")}>
                <Italic size={16} strokeWidth={2} />
              </ObButton>
              <ObButton
                label="Underline"
                active={format.underline}
                onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "underline")}>
                <Underline size={16} strokeWidth={2} />
              </ObButton>
              <ObButton
                label="Strikethrough"
                active={format.strikethrough}
                onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "strikethrough")}>
                <Strikethrough size={16} strokeWidth={2} />
              </ObButton>
              <ObButton
                label="Inline code"
                active={format.code}
                onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "code")}>
                <Code size={16} strokeWidth={2} />
              </ObButton>
              <ObColorPopover
                trigger={
                  <span className="ob-color-text">
                    A
                    <span className="ob-color-bar" style={{ background: textColor || "var(--ob-text)" }} />
                  </span>
                }
                label="Text color"
                colors={TEXT_COLORS}
                value={textColor}
                onPick={(color) => applyTextColor(editor, color)}
              />
              <ObColorPopover
                trigger={<span className="ob-color-fill" style={{ background: fillColor || "transparent" }} />}
                label="Highlight"
                colors={FILL_COLORS}
                value={fillColor}
                onPick={(color) => applyFillColor(editor, color)}
              />
              <ObButton label="Link" active={format.link} onClick={openLinkDialog}>
                <LinkIcon size={16} strokeWidth={2} />
              </ObButton>
              <ObButton label="More formatting" active={more} onClick={() => setMore((m) => !m)}>
                <MoreHorizontal size={16} strokeWidth={2} />
              </ObButton>
            </div>
            {more && (
              <div className="ob-bubble-row">
                <ObDropdown
                  ariaLabel="Font family"
                  value={fontFamily}
                  options={fonts.map((f) => ({ value: f, label: f, style: { fontFamily: `"${f}"` } }))}
                  onChange={(value) => applyFontFamily(editor, value)}
                  width={150}
                />
                <ObButton label="Decrease font size" onClick={() => applyFontSize(editor, sizeInPt(fontSize) - 1)}>
                  <Minus size={14} strokeWidth={2} />
                </ObButton>
                <span className="ob-size-value">{sizeInPt(fontSize)}</span>
                <ObButton label="Increase font size" onClick={() => applyFontSize(editor, sizeInPt(fontSize) + 1)}>
                  <Plus size={14} strokeWidth={2} />
                </ObButton>
                <ObButton
                  label="Align left"
                  active={elementFormat === "left" || elementFormat === ""}
                  onClick={() => align("left")}>
                  <AlignLeft size={16} strokeWidth={2} />
                </ObButton>
                <ObButton label="Align center" active={elementFormat === "center"} onClick={() => align("center")}>
                  <AlignCenter size={16} strokeWidth={2} />
                </ObButton>
                <ObButton label="Align right" active={elementFormat === "right"} onClick={() => align("right")}>
                  <AlignRight size={16} strokeWidth={2} />
                </ObButton>
                <ObButton label="Justify" active={elementFormat === "justify"} onClick={() => align("justify")}>
                  <AlignJustify size={16} strokeWidth={2} />
                </ObButton>
                <ObButton label="Clear formatting" onClick={() => clearFormatting(editor)}>
                  <RemoveFormatting size={16} strokeWidth={2} />
                </ObButton>
              </div>
            )}
          </div>,
          document.body,
        )}
      {linkDialogElement}
    </>
  );
}

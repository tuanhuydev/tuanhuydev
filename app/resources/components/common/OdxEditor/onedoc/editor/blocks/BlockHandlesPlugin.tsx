import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $createNodeSelection,
  $createParagraphNode,
  $createTextNode,
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  $getSelection,
  $isElementNode,
  $isNodeSelection,
  $parseSerializedNode,
  $setSelection,
  COMMAND_PRIORITY_LOW,
  SELECTION_CHANGE_COMMAND,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
} from "lexical";
import {
  $createTableSelectionFrom,
  $isTableCellNode,
  $isTableNode,
  $isTableSelection,
  type TableNode,
} from "@lexical/table";
import { Copy, GripVertical, Lock, Plus, Trash2 } from "lucide-react";
import type { BlockType } from "../EditorChromeContext";
import { applyBlockType } from "../toolbar/formatActions";

// Hovering any top-level block shows a "+" (add a block below, opens the '/' menu) and a grip
// (select the block; opens its menu). The selected block gets the `ob-block-selected` ring.

const SELECTED = "ob-block-selected";
const TURN_INTO: { type: BlockType; label: string }[] = [
  { type: "paragraph", label: "Text" },
  { type: "h1", label: "Heading 1" },
  { type: "h2", label: "Heading 2" },
  { type: "h3", label: "Heading 3" },
  { type: "quote", label: "Quote" },
  { type: "code", label: "Code" },
];

const HANDLE_H = 26; // .ob-handle height in blocks.css

// Y of the middle of a block's first line (a table's first row), so the handles sit level with
// it whatever the block's font size or line height.
function firstLineCenter(block: HTMLElement, rect: DOMRect): number {
  const row = block.querySelector("tr");
  if (row) {
    const r = row.getBoundingClientRect();
    return r.top + r.height / 2;
  }
  const style = getComputedStyle(block);
  const lineHeight = parseFloat(style.lineHeight);
  const line = Number.isNaN(lineHeight) ? parseFloat(style.fontSize) * 1.2 : lineHeight;
  return rect.top + (parseFloat(style.paddingTop) || 0) + line / 2;
}

interface Hover {
  key: NodeKey;
  top: number;
  left: number;
  table?: boolean;
}

interface Serialized extends SerializedLexicalNode {
  children?: Serialized[];
}

function $serializeDeep(node: LexicalNode): Serialized {
  const json = node.exportJSON() as Serialized;
  if ($isElementNode(node)) json.children = node.getChildren().map($serializeDeep);
  return json;
}

function $selectBlock(node: LexicalNode): void {
  if ($isTableNode(node)) {
    const rows = (node as TableNode).getChildren().filter($isElementNode);
    const first = rows[0]?.getFirstChild();
    const last = rows[rows.length - 1]?.getLastChild();
    if ($isTableCellNode(first) && $isTableCellNode(last)) {
      $setSelection($createTableSelectionFrom(node as TableNode, first, last));
      return;
    }
  }
  const selection = $createNodeSelection();
  selection.add(node.getKey());
  $setSelection(selection);
}

// A table selection covering every cell (the block grip, select-all in the table) counts as the
// table block; a row, a column or a cell range is a partial selection and gets no block ring.
function $wholeTableKey(selection: ReturnType<typeof $getSelection>): NodeKey | null {
  if (!$isTableSelection(selection)) return null;
  const cells = selection.getNodes().filter($isTableCellNode);
  const table = cells[0] ? $findTable(cells[0]) : null;
  if (!table) return null;
  const rows = table.getChildren().filter($isElementNode);
  const first = rows[0]?.getFirstChild();
  const last = rows[rows.length - 1]?.getLastChild();
  const keys = new Set(cells.map((c) => c.getKey()));
  return first && last && keys.has(first.getKey()) && keys.has(last.getKey()) ? table.getKey() : null;
}

function $findTable(node: LexicalNode): TableNode | null {
  for (let n: LexicalNode | null = node; n; n = n.getParent()) {
    if ($isTableNode(n)) return n;
  }
  return null;
}

export default function BlockHandlesPlugin(): React.JSX.Element | null {
  const [editor] = useLexicalComposerContext();
  const [hover, setHover] = useState<Hover | null>(null);
  const [menu, setMenu] = useState<Hover | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ringed = useRef<HTMLElement | null>(null);

  const cancelHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
  }, []);
  const scheduleHide = useCallback(() => {
    cancelHide();
    hideTimer.current = setTimeout(() => setHover(null), 250);
  }, [cancelHide]);

  // Track the top-level block under the pointer. The gutter belongs to the content-editable
  // itself, so fall back to matching the pointer's Y against the blocks.
  useEffect(() => {
    const root = editor.getRootElement();
    if (!root) return;
    const onMove = (event: MouseEvent): void => {
      let el = event.target as HTMLElement | null;
      while (el && el.parentElement !== root) el = el.parentElement;
      if (!el) {
        el =
          (Array.from(root.children) as HTMLElement[]).find((child) => {
            const rect = child.getBoundingClientRect();
            return event.clientY >= rect.top && event.clientY <= rect.bottom;
          }) ?? null;
      }
      if (!el) {
        scheduleHide();
        return;
      }
      cancelHide();
      const block = el;
      let found: Hover | null = null;
      editor.read(() => {
        const node = $getNearestNodeFromDOMNode(block)?.getTopLevelElement();
        if (!node) return;
        const rect = block.getBoundingClientRect();
        found = {
          key: node.getKey(),
          top: firstLineCenter(block, rect) - HANDLE_H / 2,
          left: rect.left - 58,
        };
      });
      setHover((prev) =>
        prev && found && prev.key === found.key && prev.top === found.top && prev.left === found.left ? prev : found,
      );
    };
    const hide = (): void => setHover(null);
    root.addEventListener("mousemove", onMove);
    root.addEventListener("mouseleave", scheduleHide);
    document.addEventListener("scroll", hide, true);
    return () => {
      root.removeEventListener("mousemove", onMove);
      root.removeEventListener("mouseleave", scheduleHide);
      document.removeEventListener("scroll", hide, true);
      cancelHide();
    };
  }, [editor, cancelHide, scheduleHide]);

  // Ring on a fully selected block (node selection, or a whole-table selection).
  useEffect(() => {
    const setRing = (key: NodeKey | null): void => {
      const el = key ? editor.getElementByKey(key) : null;
      if (el === ringed.current) return;
      ringed.current?.classList.remove(SELECTED);
      el?.classList.add(SELECTED);
      ringed.current = el;
    };
    const off = editor.registerCommand(
      SELECTION_CHANGE_COMMAND,
      () => {
        let key: NodeKey | null = null;
        const selection = $getSelection();
        if ($isNodeSelection(selection)) {
          const nodes = selection.getNodes();
          if (nodes.length === 1) key = nodes[0].getTopLevelElement()?.getKey() ?? nodes[0].getKey();
        } else {
          key = $wholeTableKey(selection);
        }
        setRing(key);
        return false;
      },
      COMMAND_PRIORITY_LOW,
    );
    return () => {
      off();
      ringed.current?.classList.remove(SELECTED);
      ringed.current = null;
    };
  }, [editor]);

  // The menu belongs to the selection: close on Escape or an outside press.
  useEffect(() => {
    if (!menu) return;
    const onDown = (event: PointerEvent): void => {
      if ((event.target as HTMLElement | null)?.closest?.("[data-block-menu], .ob-grip")) return;
      setMenu(null);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setMenu(null);
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [menu]);

  const addBelow = useCallback(() => {
    if (!hover) return;
    editor.update(() => {
      const node = $getNodeByKey(hover.key);
      if (!node) return;
      const paragraph = $createParagraphNode();
      const slash = $createTextNode("/");
      paragraph.append(slash);
      node.insertAfter(paragraph);
      slash.select();
    });
    editor.focus();
  }, [editor, hover]);

  const openMenu = useCallback(() => {
    if (!hover) return;
    let table = false;
    editor.update(() => {
      const node = $getNodeByKey(hover.key);
      if (!node) return;
      table = $isTableNode(node);
      $selectBlock(node);
    });
    editor.getRootElement()?.focus({ preventScroll: true });
    setMenu(menu ? null : { ...hover, top: hover.top + 28, table });
  }, [editor, hover, menu]);

  const closeMenu = (): void => {
    setMenu(null);
    setHover(null);
  };

  const remove = (): void => {
    if (!menu) return;
    editor.update(() => {
      $getNodeByKey(menu.key)?.remove();
    });
    closeMenu();
    editor.focus();
  };

  const duplicate = (): void => {
    if (!menu) return;
    editor.update(() => {
      const node = $getNodeByKey(menu.key);
      if (node) node.insertAfter($parseSerializedNode($serializeDeep(node)));
    });
    closeMenu();
    editor.focus();
  };

  const turnInto = (type: BlockType): void => {
    if (!menu) return;
    editor.update(() => {
      const node = $getNodeByKey(menu.key);
      if ($isElementNode(node)) node.selectStart();
    });
    applyBlockType(editor, type);
    closeMenu();
    editor.focus();
  };

  if (!hover && !menu) return null;
  const keepOpen = { onMouseEnter: cancelHide, onMouseLeave: scheduleHide };
  return createPortal(
    <>
      {hover && (
        <div className="ob-handles" style={{ top: hover.top, left: hover.left }} {...keepOpen}>
          <button
            type="button"
            className="ob-handle"
            aria-label="Add block below"
            data-tip="Add a block below"
            onMouseDown={(e) => e.preventDefault()}
            onClick={addBelow}>
            <Plus size={16} />
          </button>
          <button
            type="button"
            className="ob-handle ob-grip"
            aria-label="Select block"
            data-tip="Click to select · menu"
            onMouseDown={(e) => e.preventDefault()}
            onClick={openMenu}>
            <GripVertical size={16} />
          </button>
        </div>
      )}
      {menu && (
        <div
          className="ob-menu"
          data-block-menu
          role="menu"
          style={{ top: menu.top, left: menu.left }}
          onMouseDown={(e) => e.preventDefault()}>
          {!menu.table && (
            <>
              <div className="ob-menu-label">Turn into</div>
              <div className="ob-menu-chips">
                {TURN_INTO.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    role="menuitem"
                    className="ob-menu-chip"
                    onClick={() => turnInto(item.type)}>
                    {item.label}
                  </button>
                ))}
              </div>
            </>
          )}
          <button type="button" role="menuitem" className="ob-menu-item" onClick={duplicate}>
            <Copy size={16} />
            <span>Duplicate</span>
          </button>
          <button type="button" role="menuitem" className="ob-menu-item is-danger" onClick={remove}>
            <Trash2 size={16} />
            <span>Delete</span>
          </button>
        </div>
      )}
    </>,
    document.body,
  );
}

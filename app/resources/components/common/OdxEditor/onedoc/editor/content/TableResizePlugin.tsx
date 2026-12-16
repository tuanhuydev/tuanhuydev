import { useEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $getNearestNodeFromDOMNode, $getNodeByKey } from "lexical";
import { $getTableNodeFromLexicalNodeOrThrow, $isTableNode } from "@lexical/table";

const EDGE_PX = 5;
const MIN_COL_PX = 40;

// Notion-style column resizing: hover a column's right border to get a
// resize cursor, drag to move it. The dragged border trades width with the
// next column so the table keeps its overall width.
export default function TableResizePlugin(): null {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    let drag: {
      tableKey: string;
      index: number;
      startX: number;
      widths: number[];
    } | null = null;

    const cellAtEdge = (event: PointerEvent): HTMLTableCellElement | null => {
      const target = event.target as HTMLElement | null;
      const cell = target?.closest?.("td, th") as HTMLTableCellElement | null;
      if (!cell) return null;
      const row = cell.parentElement;
      if (!row || cell === row.lastElementChild) return null;
      const rect = cell.getBoundingClientRect();
      return rect.right - event.clientX <= EDGE_PX ? cell : null;
    };

    const onMove = (event: PointerEvent): void => {
      const root = editor.getRootElement();
      if (!root) return;
      if (drag) {
        const delta = event.clientX - drag.startX;
        const { index, widths } = drag;
        const pair = widths[index] + widths[index + 1];
        const left = Math.min(pair - MIN_COL_PX, Math.max(MIN_COL_PX, widths[index] + delta));
        const next = [...widths];
        next[index] = left;
        next[index + 1] = pair - left;
        const key = drag.tableKey;
        editor.update(() => {
          const node = $getNodeByKey(key);
          if (node && $isTableNode(node)) node.getWritable().setColWidths(next);
        });
        return;
      }
      // Dragging to select text or cells: don't measure layout on every move.
      if (event.buttons !== 0) {
        if (root.classList.contains("is-col-resize")) root.classList.remove("is-col-resize");
        return;
      }
      const atEdge = cellAtEdge(event) !== null;
      if (atEdge !== root.classList.contains("is-col-resize")) root.classList.toggle("is-col-resize", atEdge);
    };

    const onDown = (event: PointerEvent): void => {
      if (event.button !== 0) return;
      const cell = cellAtEdge(event);
      if (!cell) return;
      const tableEl = cell.closest("table");
      if (!tableEl) return;
      const index = cell.cellIndex;
      const widths = Array.from(tableEl.rows[0]?.cells ?? []).map((el) => el.getBoundingClientRect().width);
      if (index >= widths.length - 1) return;
      let tableKey: string | null = null;
      editor.read(() => {
        const node = $getNearestNodeFromDOMNode(cell);
        if (node) tableKey = $getTableNodeFromLexicalNodeOrThrow(node).getKey();
      });
      if (!tableKey) return;
      event.preventDefault();
      event.stopPropagation();
      drag = { tableKey, index, startX: event.clientX, widths };
      document.body.classList.add("is-col-resizing");
    };

    const onUp = (): void => {
      if (!drag) return;
      drag = null;
      document.body.classList.remove("is-col-resizing");
    };

    const unregister = editor.registerRootListener((root, prev) => {
      prev?.removeEventListener("pointerdown", onDown, true);
      root?.addEventListener("pointerdown", onDown, true);
    });
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    return () => {
      unregister();
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.body.classList.remove("is-col-resizing");
    };
  }, [editor]);

  return null;
}

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $getNearestNodeFromDOMNode, $setSelection } from "lexical";
import {
  $deleteTableColumnAtSelection,
  $createTableSelectionFrom,
  $deleteTableRowAtSelection,
  $getTableCellNodeFromLexicalNode,
  $getTableNodeFromLexicalNodeOrThrow,
  $insertTableColumnAtSelection,
  $insertTableRowAtSelection,
  $isTableCellNode,
  $isTableRowNode,
  TableCellHeaderStates,
  getTableObserverFromTableElement,
  type TableCellNode,
  type TableRowNode,
} from "@lexical/table";
import {
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  GripHorizontal,
  GripVertical,
  Trash2,
} from "lucide-react";

type Axis = "row" | "col";

interface Hover {
  table: HTMLTableElement;
  row: number;
  col: number;
}

interface MenuState {
  axis: Axis;
  index: number;
  table: HTMLTableElement;
}

interface DragState {
  axis: Axis;
  index: number;
  from: number;
  to: number;
  table: HTMLTableElement;
}

const DRAG_THRESHOLD_PX = 4;
const HIDE_DELAY_MS = 250;
const HANDLE_SHORT = 12;
const HANDLE_LONG = 26;
// Grips straddle the table's top / left border (half in, half out), so they
// stay clear of the block grip that sits further out to select the whole table.
const HANDLE_GAP = -HANDLE_SHORT / 2;

const lineRects = (table: HTMLTableElement, axis: Axis): DOMRect[] =>
  axis === "row"
    ? Array.from(table.rows).map((row) => row.getBoundingClientRect())
    : Array.from(table.rows[0]?.cells ?? []).map((cell) => cell.getBoundingClientRect());

const rectOf = (table: HTMLTableElement, axis: Axis, index: number): DOMRect | null => {
  const lines = lineRects(table, axis);
  const line = lines[index];
  if (!line) return null;
  const box = table.getBoundingClientRect();
  return axis === "row"
    ? new DOMRect(box.left, line.top, box.width, line.height)
    : new DOMRect(line.left, box.top, line.width, box.height);
};

const dropIndexAt = (table: HTMLTableElement, axis: Axis, event: PointerEvent): number => {
  const lines = lineRects(table, axis);
  const pos = axis === "row" ? event.clientY : event.clientX;
  for (let i = 0; i < lines.length; i++) {
    const end = axis === "row" ? lines[i].bottom : lines[i].right;
    if (pos <= end) return i;
  }
  return Math.max(0, lines.length - 1);
};

// Selects the cell at (row, col) of the DOM table and runs `fn` against its
// Lexical node, so Lexical's selection-based table commands act on that line.
function withCell(
  editor: ReturnType<typeof useLexicalComposerContext>[0],
  table: HTMLTableElement,
  row: number,
  col: number,
  fn: (cell: TableCellNode) => void,
): void {
  const el = table.rows[row]?.cells[col];
  if (!el) return;
  editor.update(() => {
    const node = $getNearestNodeFromDOMNode(el);
    const cell = node ? $getTableCellNodeFromLexicalNode(node) : null;
    if (!cell) return;
    cell.selectEnd();
    fn(cell);
  });
}

// Selects a whole row or column as a table selection (the highlight a click on its grip shows),
// so the line can be copied, cut or cleared. A partial selection: the table block stays unringed.
function selectLine(
  editor: ReturnType<typeof useLexicalComposerContext>[0],
  table: HTMLTableElement,
  axis: Axis,
  index: number,
): void {
  const rows = Array.from(table.rows);
  const ends =
    axis === "row"
      ? [rows[index]?.cells[0], rows[index]?.cells[(rows[index]?.cells.length ?? 1) - 1]]
      : [rows[0]?.cells[index], rows[rows.length - 1]?.cells[index]];
  if (!ends[0] || !ends[1]) return;
  editor.update(() => {
    const [a, b] = ends.map((el) => {
      const node = el ? $getNearestNodeFromDOMNode(el) : null;
      return node ? $getTableCellNodeFromLexicalNode(node) : null;
    });
    if (!a || !b) return;
    const selection = $createTableSelectionFrom($getTableNodeFromLexicalNodeOrThrow(a), a, b);
    $setSelection(selection);
    // Lexical only narrows the cell highlight for selections its own table observer made; one set
    // from code would light up every cell, so hand it over.
    getTableObserverFromTableElement(table)?.$updateTableTableSelection(selection);
  });
}

function moveLine(
  editor: ReturnType<typeof useLexicalComposerContext>[0],
  table: HTMLTableElement,
  axis: Axis,
  from: number,
  to: number,
): void {
  withCell(editor, table, 0, 0, (anyCell) => {
    const tableNode = $getTableNodeFromLexicalNodeOrThrow(anyCell);
    const rows = tableNode.getChildren().filter($isTableRowNode);
    // Header styling belongs to the position (first row / column), not to the
    // content being moved, so capture it now and write it back afterwards.
    const headers = rows.map((r) =>
      r
        .getChildren()
        .filter($isTableCellNode)
        .map((c) => c.getHeaderStyles()),
    );

    const place = (list: (TableRowNode | TableCellNode)[]): void => {
      const moving = list[from];
      const target = list[to];
      if (!moving || !target || moving === target) return;
      if (to > from) target.insertAfter(moving);
      else target.insertBefore(moving);
    };

    if (axis === "row") {
      place(rows);
    } else {
      for (const r of rows) place(r.getChildren().filter($isTableCellNode));
      const widths = tableNode.getColWidths();
      if (widths) {
        const next = [...widths];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        tableNode.getWritable().setColWidths(next);
      }
    }

    tableNode
      .getChildren()
      .filter($isTableRowNode)
      .forEach((r, ri) =>
        r
          .getChildren()
          .filter($isTableCellNode)
          .forEach((c, ci) => {
            const state = headers[ri]?.[ci];
            if (state !== undefined) c.setHeaderStyles(state, TableCellHeaderStates.BOTH);
          }),
      );
  });
}

// Notion-style row / column handles: hover a table to get a grip beside the
// row and above the column under the pointer. Click a grip for its menu
// (insert / delete), drag it to move the row or column.
export default function TableHandlesPlugin(): React.JSX.Element | null {
  const [editor] = useLexicalComposerContext();
  const [hover, setHover] = useState<Hover | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [, setTick] = useState(0);
  const hideTimer = useRef<number | null>(null);
  const busy = useRef(false);
  busy.current = menu !== null || drag !== null;

  const bump = useCallback(() => setTick((n) => n + 1), []);

  const cancelHide = (): void => {
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    hideTimer.current = null;
  };

  useEffect(() => {
    const onMove = (event: PointerEvent): void => {
      if (busy.current) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest?.("[data-table-handle]")) {
        cancelHide();
        return;
      }
      const root = editor.getRootElement();
      const cell = target?.closest?.("td, th") as HTMLTableCellElement | null;
      const table = cell?.closest("table") as HTMLTableElement | null;
      if (cell && table && root?.contains(table) && event.buttons === 0) {
        cancelHide();
        const row = (cell.parentElement as HTMLTableRowElement).rowIndex;
        const col = cell.cellIndex;
        setHover((prev) =>
          prev && prev.table === table && prev.row === row && prev.col === col ? prev : { table, row, col },
        );
        return;
      }
      if (hideTimer.current === null) {
        hideTimer.current = window.setTimeout(() => {
          hideTimer.current = null;
          if (!busy.current) setHover(null);
        }, HIDE_DELAY_MS);
      }
    };
    document.addEventListener("pointermove", onMove);
    window.addEventListener("resize", bump);
    document.addEventListener("scroll", bump, true);
    const unregister = editor.registerUpdateListener(bump);
    return () => {
      cancelHide();
      document.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", bump);
      document.removeEventListener("scroll", bump, true);
      unregister();
    };
  }, [editor, bump]);

  // Close the menu on outside press or Escape.
  useEffect(() => {
    if (!menu) return;
    const onDown = (event: PointerEvent): void => {
      const target = event.target as HTMLElement | null;
      if (target?.closest?.("[data-table-menu]")) return;
      setMenu(null);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setMenu(null);
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const active = menu ?? drag ?? null;
  const table = active?.table ?? hover?.table ?? null;

  // A deleted table (or one removed by undo) leaves a detached element behind.
  useLayoutEffect(() => {
    if (table && !table.isConnected) {
      setHover(null);
      setMenu(null);
      setDrag(null);
    }
  }, [table]);

  if (!table || !table.isConnected) return null;

  const rowIndex = active?.axis === "row" ? active.index : hover?.row ?? 0;
  const colIndex = active?.axis === "col" ? active.index : hover?.col ?? 0;
  const tableBox = table.getBoundingClientRect();
  const rowBox = rectOf(table, "row", rowIndex);
  const colBox = rectOf(table, "col", colIndex);
  if (!rowBox || !colBox) return null;

  const startDrag = (axis: Axis, event: React.PointerEvent): void => {
    if (event.button !== 0) return;
    event.preventDefault();
    const index = axis === "row" ? rowIndex : colIndex;
    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;
    let to = index;

    const onMove = (e: PointerEvent): void => {
      if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) < DRAG_THRESHOLD_PX) return;
      moved = true;
      to = dropIndexAt(table, axis, e);
      setDrag({ axis, index, from: index, to, table });
    };
    const finish = (e: PointerEvent): void => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", finish);
      document.removeEventListener("pointercancel", finish);
      document.body.classList.remove("is-table-dragging");
      setDrag(null);
      if (!moved) {
        if (e.type === "pointerup") {
          selectLine(editor, table, axis, index);
          setMenu({ axis, index, table });
        }
        return;
      }
      if (e.type === "pointerup" && to !== index) {
        moveLine(editor, table, axis, index, to);
        setHover((prev) =>
          prev ? { ...prev, row: axis === "row" ? to : prev.row, col: axis === "col" ? to : prev.col } : prev,
        );
      }
    };
    document.body.classList.add("is-table-dragging");
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", finish);
    document.addEventListener("pointercancel", finish);
  };

  const runMenu = (action: (cell: TableCellNode) => void): void => {
    if (!menu) return;
    const row = menu.axis === "row" ? menu.index : 0;
    const col = menu.axis === "col" ? menu.index : 0;
    setMenu(null);
    withCell(editor, menu.table, row, col, action);
    editor.focus();
  };

  const rowHandle = {
    left: tableBox.left - HANDLE_SHORT - HANDLE_GAP,
    top: rowBox.top + rowBox.height / 2 - HANDLE_LONG / 2,
  };
  const colHandle = {
    left: colBox.left + colBox.width / 2 - HANDLE_LONG / 2,
    top: tableBox.top - HANDLE_SHORT - HANDLE_GAP,
  };

  const highlight = active ? rectOf(active.table, active.axis, drag ? drag.from : active.index) : null;
  const dropLine =
    drag && drag.to !== drag.from
      ? (() => {
          const target = rectOf(drag.table, drag.axis, drag.to);
          if (!target) return null;
          const after = drag.to > drag.from;
          return drag.axis === "row"
            ? {
                left: target.left,
                top: (after ? target.bottom : target.top) - 1,
                width: target.width,
                height: 2,
              }
            : {
                left: (after ? target.right : target.left) - 1,
                top: target.top,
                width: 2,
                height: target.height,
              };
        })()
      : null;

  const menuPos = menu
    ? menu.axis === "row"
      ? { left: rowHandle.left + HANDLE_SHORT + 6, top: rowHandle.top + HANDLE_LONG + 4 }
      : { left: colHandle.left, top: colHandle.top + HANDLE_SHORT + 6 }
    : null;

  const showTips = !menu && !drag;

  return createPortal(
    <div className="table-handles">
      {highlight && (
        <div
          className="table-handle-highlight"
          style={{
            left: highlight.left,
            top: highlight.top,
            width: highlight.width,
            height: highlight.height,
          }}
        />
      )}
      {dropLine && <div className="table-handle-drop" style={dropLine} />}
      <button
        type="button"
        data-table-handle
        data-tip={showTips ? "Click for row options · drag to move" : undefined}
        className={`table-handle is-row${active?.axis === "row" ? " is-active" : ""}`}
        style={{ left: rowHandle.left, top: rowHandle.top }}
        aria-label="Row options"
        onPointerDown={(event) => startDrag("row", event)}
        onMouseDown={(event) => event.preventDefault()}>
        <GripVertical size={10} />
      </button>
      <button
        type="button"
        data-table-handle
        data-tip={showTips ? "Click for column options · drag to move" : undefined}
        className={`table-handle is-col${active?.axis === "col" ? " is-active" : ""}`}
        style={{ left: colHandle.left, top: colHandle.top }}
        aria-label="Column options"
        onPointerDown={(event) => startDrag("col", event)}
        onMouseDown={(event) => event.preventDefault()}>
        <GripHorizontal size={10} />
      </button>
      {menu && menuPos && (
        <div
          className="table-menu"
          data-table-menu
          role="menu"
          style={{
            left: Math.max(8, Math.min(menuPos.left, window.innerWidth - 220)),
            top: Math.max(8, Math.min(menuPos.top, window.innerHeight - 140)),
          }}
          onMouseDown={(event) => event.preventDefault()}>
          {menu.axis === "row" ? (
            <>
              <MenuItem
                icon={<ArrowUpToLine size={16} />}
                label="Insert row above"
                onClick={() => runMenu(() => $insertTableRowAtSelection(false))}
              />
              <MenuItem
                icon={<ArrowDownToLine size={16} />}
                label="Insert row below"
                onClick={() => runMenu(() => $insertTableRowAtSelection(true))}
              />
              <MenuItem
                icon={<Trash2 size={16} />}
                label="Delete row"
                danger
                onClick={() => runMenu(() => $deleteTableRowAtSelection())}
              />
            </>
          ) : (
            <>
              <MenuItem
                icon={<ArrowLeftToLine size={16} />}
                label="Insert column left"
                onClick={() => runMenu(() => $insertTableColumnAtSelection(false))}
              />
              <MenuItem
                icon={<ArrowRightToLine size={16} />}
                label="Insert column right"
                onClick={() => runMenu(() => $insertTableColumnAtSelection(true))}
              />
              <MenuItem
                icon={<Trash2 size={16} />}
                label="Delete column"
                danger
                onClick={() => runMenu(() => $deleteTableColumnAtSelection())}
              />
            </>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}

function MenuItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}): React.JSX.Element {
  return (
    <button type="button" role="menuitem" className={`table-menu-item${danger ? " is-danger" : ""}`} onClick={onClick}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

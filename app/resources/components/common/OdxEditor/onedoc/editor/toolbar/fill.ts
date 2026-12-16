import { $isRangeSelection, type BaseSelection } from "lexical";
import { $getSelectionStyleValueForProperty, $patchStyleText } from "@lexical/selection";
import { $getTableCellNodeFromLexicalNode, $isTableSelection } from "@lexical/table";

// One "fill" control serves two targets: highlighted text, or the background of
// table cells. Cells are the target when whole cells are selected or the caret
// sits in a cell with no text selected; otherwise it highlights the text.

function $cellsOf(selection: BaseSelection | null) {
  if ($isTableSelection(selection)) {
    return selection.getNodes().flatMap((node) => {
      const cell = $getTableCellNodeFromLexicalNode(node);
      return cell ? [cell] : [];
    });
  }
  if ($isRangeSelection(selection) && selection.isCollapsed()) {
    const cell = $getTableCellNodeFromLexicalNode(selection.anchor.getNode());
    return cell ? [cell] : [];
  }
  return [];
}

/** Current fill under the selection ('' = none) and what applying one would change. */
export function $getFill(selection: BaseSelection | null): {
  target: "cell" | "text";
  color: string;
} {
  const cells = $cellsOf(selection);
  if (cells.length > 0) return { target: "cell", color: cells[0].getBackgroundColor() ?? "" };
  if ($isRangeSelection(selection)) {
    return {
      target: "text",
      color: $getSelectionStyleValueForProperty(selection, "background-color", ""),
    };
  }
  return { target: "text", color: "" };
}

export function $applyFill(selection: BaseSelection | null, color: string | null): void {
  const cells = $cellsOf(selection);
  if (cells.length > 0) {
    for (const cell of cells) cell.setBackgroundColor(color);
  } else if ($isRangeSelection(selection)) {
    $patchStyleText(selection, { "background-color": color });
  }
}

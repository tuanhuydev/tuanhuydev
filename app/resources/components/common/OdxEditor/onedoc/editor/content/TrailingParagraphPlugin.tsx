import { useEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $createParagraphNode, $getRoot, $isParagraphNode } from "lexical";

// Non-text blocks (a table, a diagram) can end up as the very last node in
// the document — right after inserting one at the end, or after the user
// deletes whatever used to follow it. When that happens there's nowhere for
// a text cursor to land below it, so Enter/continued typing can get stuck.
// This guarantees the document always ends in a plain paragraph, so there's
// always somewhere to click and keep typing after a table or a chart.
export default function TrailingParagraphPlugin(): null {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    function checkAndFix(): void {
      let needsFix = false;
      editor.getEditorState().read(() => {
        const last = $getRoot().getLastChild();
        needsFix = last !== null && !$isParagraphNode(last);
      });
      if (!needsFix) return;

      // Defer to its own update so this doesn't run inside a listener
      // that's still flushing the update that triggered it.
      queueMicrotask(() => {
        // 'history-merge': an automatic structural fix, not a user edit — it
        // must not mark a freshly opened document as having unsaved changes.
        editor.update(
          () => {
            const root = $getRoot();
            const last = root.getLastChild();
            if (last !== null && !$isParagraphNode(last)) {
              root.append($createParagraphNode());
            }
          },
          { tag: "history-merge" },
        );
      });
    }

    // Covers a document that was already saved ending in a table/diagram
    // (opened from disk), not just ones created during this session.
    checkAndFix();

    return editor.registerUpdateListener(() => checkAndFix());
  }, [editor]);

  return null;
}

import { useEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $isListItemNode } from "@lexical/list";
import { $getNearestNodeFromDOMNode } from "lexical";

// Width of the checkbox gutter on a checklist row (matches padding-left in global.css).
const CHECKBOX_GUTTER = 26;

// Double-clicking a to-do row selects the whole row instead of a single word.
// Double-clicking the checkbox itself is left alone (it just toggles).
export default function ChecklistRowSelectPlugin(): null {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    const onDoubleClick = (event: MouseEvent): void => {
      const target = event.target as HTMLElement | null;
      const li = target?.closest<HTMLElement>(".editor-listitem-checked, .editor-listitem-unchecked");
      if (!li) return;
      if (event.clientX - li.getBoundingClientRect().left < CHECKBOX_GUTTER) return;

      event.preventDefault();
      editor.update(() => {
        const node = $getNearestNodeFromDOMNode(li);
        if ($isListItemNode(node)) node.select(0, node.getChildrenSize());
      });
    };

    return editor.registerRootListener((root, prevRoot) => {
      prevRoot?.removeEventListener("dblclick", onDoubleClick);
      root?.addEventListener("dblclick", onDoubleClick);
    });
  }, [editor]);

  return null;
}

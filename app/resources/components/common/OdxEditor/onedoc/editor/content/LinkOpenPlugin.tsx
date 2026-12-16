import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useEffect } from "react";

/** Clicking a link in the document opens it in the system browser. */
export default function LinkOpenPlugin(): null {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    // One handler for the life of the effect, so the same reference is added and removed.
    const onClick = (event: MouseEvent): void => {
      if (event.button !== 0) return;
      const anchor = (event.target as HTMLElement | null)?.closest("a[href]");
      const href = anchor?.getAttribute("href");
      if (!href || !/^(https?|mailto):/i.test(href)) return;
      event.preventDefault();
      // The main process routes window.open to the default browser.
      window.open(href);
    };
    // Lexical calls this with the new root and the previous one; its return value is ignored.
    const unregister = editor.registerRootListener((root, previous) => {
      previous?.removeEventListener("click", onClick);
      root?.addEventListener("click", onClick);
    });
    return () => {
      unregister();
      editor.getRootElement()?.removeEventListener("click", onClick);
    };
  }, [editor]);

  return null;
}

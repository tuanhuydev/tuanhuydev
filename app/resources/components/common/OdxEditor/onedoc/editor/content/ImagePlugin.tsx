import { useEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { COMMAND_PRIORITY_HIGH, DROP_COMMAND, PASTE_COMMAND } from "lexical";
import { imageFilesFrom, insertImageFiles } from "../image/insertImage";

/** Paste or drop pictures straight into the page. */
export default function ImagePlugin(): null {
  const [editor] = useLexicalComposerContext();
  useEffect(() => {
    const unsubscribePaste = editor.registerCommand(
      PASTE_COMMAND,
      (event) => {
        const data = (event as ClipboardEvent).clipboardData;
        // A block copied from One Doc also carries a picture file for other apps; the exact copy wins.
        if (data?.types.includes("application/x-lexical-editor")) return false;
        const html = data?.getData("text/html") ?? "";
        if (html.includes("data-onedoc-diagram") || /<img[^>]+src="data:image\//i.test(html)) return false;
        const files = imageFilesFrom(data);
        if (files.length === 0) return false;
        event.preventDefault();
        void insertImageFiles(editor, files);
        return true;
      },
      COMMAND_PRIORITY_HIGH,
    );
    const unsubscribeDrop = editor.registerCommand(
      DROP_COMMAND,
      (event) => {
        const files = imageFilesFrom(event.dataTransfer);
        if (files.length === 0) return false;
        event.preventDefault();
        void insertImageFiles(editor, files);
        return true;
      },
      COMMAND_PRIORITY_HIGH,
    );
    return () => {
      unsubscribePaste();
      unsubscribeDrop();
    };
  }, [editor]);
  return null;
}

import { useEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $getSelection, $isRangeSelection, COMMAND_PRIORITY_HIGH, PASTE_COMMAND } from "lexical";
import { $toggleLink } from "@lexical/link";

function isLikelyUrl(text: string): boolean {
  if (!text || /\s/.test(text)) return false;
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(candidate);
    return url.hostname.includes(".");
  } catch {
    return false;
  }
}

// Mirrors the Google Docs / Word convention: pasting a URL over a text
// selection turns the selected text into a link to that URL, instead of
// replacing the text with the raw pasted URL.
export default function LinkPastePlugin(): null {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    return editor.registerCommand(
      PASTE_COMMAND,
      (event) => {
        if (!(event instanceof ClipboardEvent)) return false;
        const selection = $getSelection();
        if (!$isRangeSelection(selection) || selection.isCollapsed()) return false;

        const pasted = event.clipboardData?.getData("text/plain")?.trim() ?? "";
        if (!pasted || !isLikelyUrl(pasted)) return false;

        event.preventDefault();
        $toggleLink(pasted);
        return true;
      },
      COMMAND_PRIORITY_HIGH,
    );
  }, [editor]);

  return null;
}

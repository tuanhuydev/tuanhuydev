import { useEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { COMMAND_PRIORITY_CRITICAL, KEY_TAB_COMMAND, OUTDENT_CONTENT_COMMAND } from "lexical";

// TabIndentationPlugin (registered alongside this one) already binds Tab -> indent
// and Shift+Tab -> outdent, matching the Google Docs/Word convention. This adds an
// explicit Cmd/Ctrl+Shift+Tab alias for outdent on top of that, as requested.
export default function OutdentShortcutPlugin(): null {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    return editor.registerCommand(
      KEY_TAB_COMMAND,
      (event: KeyboardEvent) => {
        if (!event.shiftKey || !(event.metaKey || event.ctrlKey)) return false;
        event.preventDefault();
        editor.dispatchCommand(OUTDENT_CONTENT_COMMAND, undefined);
        return true;
      },
      COMMAND_PRIORITY_CRITICAL,
    );
  }, [editor]);

  return null;
}

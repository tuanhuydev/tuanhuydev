import { useCallback, useState } from "react";
import type { LexicalEditor, RangeSelection } from "lexical";
import { $createTextNode, $getNodeByKey, $getSelection, $isRangeSelection, $setSelection } from "lexical";
import { $createLinkNode, $isLinkNode, LinkNode } from "@lexical/link";
import { $getNearestNodeOfType } from "@lexical/utils";
import LinkDialog from "./LinkDialog";

interface LinkDialogState {
  mode: "insert" | "edit";
  nodeKey: string | null;
  text: string;
  url: string;
  savedSelection: RangeSelection | null;
}

/** Link insert/edit dialog logic shared by the classic toolbar and the block view's bubble. */
export function useLinkDialog(editor: LexicalEditor): {
  openLinkDialog: () => void;
  linkDialogElement: React.JSX.Element | null;
} {
  const [linkDialog, setLinkDialog] = useState<LinkDialogState | null>(null);

  const openLinkDialog = useCallback(() => {
    editor.getEditorState().read(() => {
      const selection = $getSelection();
      if (!$isRangeSelection(selection)) return;

      const anchorNode = selection.anchor.getNode();
      const linkNode = $isLinkNode(anchorNode) ? anchorNode : $getNearestNodeOfType(anchorNode, LinkNode);

      if (linkNode) {
        setLinkDialog({
          mode: "edit",
          nodeKey: linkNode.getKey(),
          text: linkNode.getTextContent(),
          url: linkNode.getURL(),
          savedSelection: null,
        });
      } else {
        const text = selection.isCollapsed() ? "" : selection.getTextContent();
        setLinkDialog({
          mode: "insert",
          nodeKey: null,
          text,
          url: "",
          savedSelection: selection.clone(),
        });
      }
    });
  }, [editor]);

  const closeLinkDialog = useCallback(() => setLinkDialog(null), []);

  const removeLinkFromDialog = useCallback(() => {
    if (!linkDialog || linkDialog.mode !== "edit" || !linkDialog.nodeKey) return;
    const nodeKey = linkDialog.nodeKey;
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if (!$isLinkNode(node)) return;
      for (const child of node.getChildren()) node.insertBefore(child);
      node.remove();
    });
    setLinkDialog(null);
  }, [editor, linkDialog]);

  const submitLinkDialog = useCallback(
    (value: { text: string; url: string }) => {
      if (!linkDialog) return;
      const trimmedUrl = value.url.trim();
      const trimmedText = value.text.trim() || trimmedUrl;
      if (!trimmedUrl) {
        setLinkDialog(null);
        return;
      }

      if (linkDialog.mode === "edit" && linkDialog.nodeKey) {
        const nodeKey = linkDialog.nodeKey;
        editor.update(() => {
          const node = $getNodeByKey(nodeKey);
          if (!$isLinkNode(node)) return;
          node.setURL(trimmedUrl);
          if (node.getTextContent() !== trimmedText) {
            for (const child of node.getChildren()) child.remove();
            node.append($createTextNode(trimmedText));
          }
        });
      } else {
        const savedSelection = linkDialog.savedSelection;
        editor.update(() => {
          if (savedSelection) $setSelection(savedSelection.clone());
          const selection = $getSelection();
          const linkNode = $createLinkNode(trimmedUrl);
          linkNode.append($createTextNode(trimmedText));
          if ($isRangeSelection(selection)) selection.insertNodes([linkNode]);
        });
      }
      setLinkDialog(null);
    },
    [editor, linkDialog],
  );

  const linkDialogElement = linkDialog ? (
    <LinkDialog
      mode={linkDialog.mode}
      initialText={linkDialog.text}
      initialUrl={linkDialog.url}
      onSubmit={submitLinkDialog}
      onRemove={linkDialog.mode === "edit" ? removeLinkFromDialog : undefined}
      onClose={closeLinkDialog}
    />
  ) : null;

  return { openLinkDialog, linkDialogElement };
}

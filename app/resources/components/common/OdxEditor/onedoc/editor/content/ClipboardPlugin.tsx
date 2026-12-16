import { useEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $getSelection,
  $isElementNode,
  $isNodeSelection,
  type LexicalNode,
  type SerializedLexicalNode,
  COMMAND_PRIORITY_HIGH,
  COPY_COMMAND,
  CUT_COMMAND,
  type LexicalEditor,
} from "lexical";
import { $isCodeNode } from "@lexical/code";

function $serialize(node: LexicalNode): SerializedLexicalNode {
  const json = node.exportJSON() as SerializedLexicalNode & { children?: SerializedLexicalNode[] };
  if ($isElementNode(node)) json.children = node.getChildren().map($serialize);
  return json;
}

/**
 * Lexical copies a node selection without the children of an element, so a selected code
 * block would paste as an empty block. Write the whole block ourselves.
 */
function copyCodeBlock(editor: LexicalEditor, event: ClipboardEvent | KeyboardEvent | null, cut: boolean): boolean {
  const selection = $getSelection();
  if (!$isNodeSelection(selection)) return false;
  const nodes = selection.getNodes();
  if (nodes.length !== 1 || !$isCodeNode(nodes[0])) return false;
  const code = nodes[0];
  const data = event && "clipboardData" in event ? event.clipboardData : null;
  if (!data) return false;
  const element = editor.getElementByKey(code.getKey());
  event?.preventDefault();
  data.setData("text/plain", code.getTextContent());
  data.setData("text/html", element?.outerHTML ?? "");
  data.setData(
    "application/x-lexical-editor",
    JSON.stringify({ namespace: editor._config.namespace, nodes: [$serialize(code)] }),
  );
  if (cut) code.remove();
  return true;
}

export default function ClipboardPlugin(): null {
  const [editor] = useLexicalComposerContext();
  useEffect(() => {
    const offs = [
      editor.registerCommand(COPY_COMMAND, (event) => copyCodeBlock(editor, event, false), COMMAND_PRIORITY_HIGH),
      editor.registerCommand(CUT_COMMAND, (event) => copyCodeBlock(editor, event, true), COMMAND_PRIORITY_HIGH),
    ];
    return () => offs.forEach((off) => off());
  }, [editor]);
  return null;
}

"use client";

import { ContentSyncPlugin } from "./ContentSyncPlugin";
import "./content.css";
import styles from "./index.module.css";
import { ODX_NODES } from "./nodes";
import BlocksContentArea from "./onedoc/editor/blocks/BlocksContentArea";
import theme from "./onedoc/editor/theme";
import { InitialConfigType, LexicalComposer } from "@lexical/react/LexicalComposer";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useCallback, useEffect, useState } from "react";

const initialConfig: InitialConfigType = {
  namespace: "odx",
  theme: { ...theme, hr: "editor-hr" },
  nodes: ODX_NODES,
  onError: (error) => console.error(error),
};

function EditablePlugin({ editable }: { editable: boolean }) {
  const [editor] = useLexicalComposerContext();
  useEffect(() => editor.setEditable(editable), [editor, editable]);
  return null;
}

export interface OdxEditorProps {
  value?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** One Doc's pageless block editor, reading and writing post content. */
export default function OdxEditor({ value = "", onChange, disabled = false }: OdxEditorProps) {
  const [failed, setFailed] = useState(false);
  const handleError = useCallback((error: unknown) => {
    console.error(error);
    setFailed(true);
  }, []);

  if (failed) {
    return (
      <p role="alert" className={styles.error}>
        This content could not be opened in the editor. It has been left unchanged.
      </p>
    );
  }

  return (
    <div className={styles.editor}>
      <LexicalComposer initialConfig={initialConfig}>
        <BlocksContentArea />
        <ContentSyncPlugin value={value} onChange={onChange} onError={handleError} />
        <EditablePlugin editable={!disabled} />
      </LexicalComposer>
    </div>
  );
}

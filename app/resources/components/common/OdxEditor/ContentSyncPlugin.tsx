"use client";

import { renderSignature, toEditorState, trimDocument } from "./document";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import type { OdxDocument } from "@tuanhuydev/odx-render";
import { CLEAR_HISTORY_COMMAND } from "lexical";
import { useEffect, useEffectEvent, useRef } from "react";

export interface ContentSyncPluginProps {
  value: string;
  onChange: (value: string) => void;
  onError: (error: unknown) => void;
}

/**
 * Keeps the form's string and the editor in step. Content is only rewritten (as .odx JSON) once the
 * document really differs from what was loaded, so opening or saving an untouched post leaves the
 * stored string exactly as it was.
 */
export function ContentSyncPlugin({ value, onChange, onError }: ContentSyncPluginProps) {
  const [editor] = useLexicalComposerContext();
  /** The stored string that was loaded, and how the editor's copy of it renders. */
  const loaded = useRef<{ source: string; signature: string } | null>(null);
  const current = useRef<string | null>(null);
  // Always the latest callbacks, without reloading or re-subscribing when their identity changes.
  const emit = useEffectEvent(onChange);
  const fail = useEffectEvent(onError);

  useEffect(() => {
    if (value === current.current) return;
    current.current = value;
    loaded.current = null;
    try {
      const state = editor.parseEditorState(toEditorState(value));
      const signature = renderSignature(state.toJSON() as unknown as OdxDocument);
      // Outside React's commit: decorator nodes (diagrams, ad banners) render with flushSync.
      queueMicrotask(() => {
        if (current.current !== value) return;
        editor.setEditorState(state, { tag: "history-merge" });
        editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined);
        loaded.current = { source: value, signature };
      });
    } catch (error) {
      // Never emit for content the editor could not read, or saving would destroy it.
      fail(error);
    }
  }, [editor, value]);

  useEffect(
    () =>
      editor.registerUpdateListener(({ editorState, dirtyElements, dirtyLeaves }) => {
        if (!loaded.current || (!dirtyElements.size && !dirtyLeaves.size)) return;
        const doc = editorState.toJSON() as unknown as OdxDocument;
        const next =
          renderSignature(doc) === loaded.current.signature ? loaded.current.source : JSON.stringify(trimDocument(doc));
        if (next === current.current) return;
        current.current = next;
        emit(next);
      }),
    [editor],
  );

  return null;
}

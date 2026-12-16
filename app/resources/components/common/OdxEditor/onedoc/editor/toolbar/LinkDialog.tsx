import { useEffect, useRef, useState } from "react";

export interface LinkDialogValue {
  text: string;
  url: string;
}

interface LinkDialogProps {
  mode: "insert" | "edit";
  initialText: string;
  initialUrl: string;
  onSubmit: (value: LinkDialogValue) => void;
  onRemove?: () => void;
  onClose: () => void;
}

// A small modal used by the toolbar's Link button: pre-filled with the
// existing link's text/url when the cursor is inside a link (edit mode),
// or empty/selection-text otherwise (insert mode) — matching Google Docs'
// and Word's "insert link" popover behavior instead of a bare prompt().
export default function LinkDialog({
  mode,
  initialText,
  initialUrl,
  onSubmit,
  onRemove,
  onClose,
}: LinkDialogProps): React.JSX.Element {
  const [text, setText] = useState(initialText);
  const [url, setUrl] = useState(initialUrl);
  const urlInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    urlInputRef.current?.focus();
    urlInputRef.current?.select();
  }, []);

  function handleSubmit(event: React.FormEvent): void {
    event.preventDefault();
    if (!url.trim()) return;
    onSubmit({ text, url });
  }

  function handleKeyDown(event: React.KeyboardEvent): void {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
    }
  }

  return (
    <div className="link-dialog-overlay" onMouseDown={onClose}>
      <form
        className="link-dialog"
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={handleKeyDown}
        onSubmit={handleSubmit}>
        <div className="link-dialog-title">{mode === "edit" ? "Edit link" : "Insert link"}</div>
        <label className="link-dialog-field">
          <span>Text</span>
          <input type="text" value={text} placeholder="Link text" onChange={(event) => setText(event.target.value)} />
        </label>
        <label className="link-dialog-field">
          <span>Link</span>
          <input
            ref={urlInputRef}
            type="text"
            value={url}
            placeholder="https://example.com"
            onChange={(event) => setUrl(event.target.value)}
          />
        </label>
        <div className="link-dialog-actions">
          {mode === "edit" && onRemove ? (
            <button type="button" className="link-dialog-button is-danger" onClick={onRemove}>
              Remove link
            </button>
          ) : (
            <span />
          )}
          <div className="link-dialog-actions-right">
            <button type="button" className="link-dialog-button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="link-dialog-button is-primary" disabled={!url.trim()}>
              {mode === "edit" ? "Save" : "Insert"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

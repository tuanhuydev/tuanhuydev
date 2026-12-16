import { useCallback, useEffect, useState } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useEditorChrome } from "../EditorChromeContext";

/**
 * Slim right-edge rail: one tick per heading (longer for higher levels), the heading in view
 * highlighted. Hovering opens the heading titles; clicking one scrolls to it. Replaces the
 * classic left outline sidebar in the block view.
 */
export default function OutlineRail({
  scrollRef,
}: {
  scrollRef: React.RefObject<HTMLElement | null>;
}): React.JSX.Element | null {
  const [editor] = useLexicalComposerContext();
  const { outline } = useEditorChrome();
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const updateActive = useCallback(() => {
    const scroller = scrollRef.current;
    if (!scroller || outline.length === 0) {
      setActiveKey(null);
      return;
    }
    const limit = scroller.getBoundingClientRect().top + 96;
    let current = outline[0].key;
    for (const item of outline) {
      const el = editor.getElementByKey(item.key);
      if (el && el.getBoundingClientRect().top <= limit) current = item.key;
    }
    setActiveKey(current);
  }, [editor, outline, scrollRef]);

  useEffect(() => {
    updateActive();
    const scroller = scrollRef.current;
    scroller?.addEventListener("scroll", updateActive, { passive: true });
    return () => scroller?.removeEventListener("scroll", updateActive);
  }, [scrollRef, updateActive]);

  if (outline.length === 0) return null;

  const goTo = (key: string): void => {
    editor.getElementByKey(key)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <nav className="ob-rail" aria-label="Outline">
      <ul className="ob-rail-ticks">
        {outline.map((item) => (
          <li key={item.key}>
            <button
              type="button"
              className={`ob-tick level-${item.level}${item.key === activeKey ? " is-active" : ""}`}
              aria-label={item.text || "Untitled heading"}
              onClick={() => goTo(item.key)}
            />
          </li>
        ))}
      </ul>
      <div className="ob-rail-panel">
        {outline.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`ob-rail-item level-${item.level}${item.key === activeKey ? " is-active" : ""}`}
            onClick={() => goTo(item.key)}>
            {item.text || "Untitled heading"}
          </button>
        ))}
      </div>
    </nav>
  );
}

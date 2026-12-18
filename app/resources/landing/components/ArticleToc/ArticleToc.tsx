"use client";

import { ChevronDown } from "lucide-react";
import styles from "./article-toc.module.css";
import { type MouseEvent, useEffect, useState } from "react";

export interface ArticleTocItem {
  id: string;
  text: string;
  /** 0 for a section, 1 for a sub-section. */
  depth: number;
}

/** How far below the top of the window a heading counts as "being read": clears the fixed nav. */
const READ_LINE = 140;

/**
 * "On this page" for an article. A sticky rail beside the text on wide screens, a collapsible card above
 * it on narrow ones. The section being read is highlighted and marked aria-current.
 */
export default function ArticleToc({ items }: { items: ArticleTocItem[] }) {
  const [open, setOpen] = useState(false);
  const sectionCount = items.filter((item) => item.depth === 0).length;
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const headings = items.map((item) => document.getElementById(item.id)).filter((el): el is HTMLElement => !!el);
    if (!headings.length) return;

    let raf = 0;
    const update = () => {
      raf = 0;
      let current: string | null = null;
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top <= READ_LINE) current = heading.id;
        else break;
      }
      // At the very bottom the last sections may never reach the line; count them as read.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        current = headings[headings.length - 1].id;
      }
      setActiveId(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [items]);

  const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    setActiveId(id);
    setOpen(false);
    // Move focus to the heading too, so keyboard and screen-reader users continue from there.
    const target = document.getElementById(id);
    if (target) {
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    }
    event.currentTarget.blur();
  };

  return (
    <nav className={styles.toc} aria-label="On this page" data-open={open}>
      <p className={styles.label}>On this page</p>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls="article-toc-list"
        onClick={() => setOpen((value) => !value)}>
        <span>On this page</span>
        <span className={styles.count}>
          {sectionCount} {sectionCount === 1 ? "section" : "sections"}
        </span>
        <ChevronDown size={16} className={styles.chevron} aria-hidden="true" />
      </button>
      <ol className={styles.list} id="article-toc-list">
        {items.map((item) => (
          <li key={item.id} className={item.depth > 0 ? styles.sub : undefined}>
            <a
              className={styles.link}
              href={`#${item.id}`}
              aria-current={item.id === activeId ? "location" : undefined}
              onClick={(event) => handleLinkClick(event, item.id)}>
              {item.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

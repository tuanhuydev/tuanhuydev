"use client";

import { Menu, X } from "lucide-react";
import styles from "./site-nav.module.css";
import type { NavItem } from "./SiteNav";
import Link from "next/link";
import { type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";

interface MobileMenuProps {
  links: NavItem[];
  products: NavItem[];
  current?: string;
}

/** The nav's links behind a menu button, shown only on narrow screens. */
export default function MobileMenu({ links, products, current }: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrapperRef.current?.contains(event.target)) close();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open, close]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && open) {
      close();
      buttonRef.current?.focus();
    }
  };

  const renderItem = (item: NavItem) => {
    const isCurrent = item.key === current;
    return (
      <li key={item.href}>
        {item.href.startsWith("http") ? (
          <a className={styles.menuItem} href={item.href} onClick={close}>
            {item.label}
          </a>
        ) : (
          <Link
            className={styles.menuItem}
            href={item.href}
            onClick={close}
            aria-current={isCurrent ? "page" : undefined}>
            {item.label}
          </Link>
        )}
      </li>
    );
  };

  return (
    <div ref={wrapperRef} onKeyDown={handleKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.menuButton}
        aria-expanded={open}
        aria-controls="site-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((value) => !value)}>
        {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
      </button>

      {open && (
        <div className={styles.menuPanel} id="site-menu">
          <ul className={styles.menuList}>{links.map(renderItem)}</ul>
          <p className={styles.menuGroupLabel}>Products</p>
          <ul className={styles.menuList}>{products.map(renderItem)}</ul>
        </div>
      )}
    </div>
  );
}

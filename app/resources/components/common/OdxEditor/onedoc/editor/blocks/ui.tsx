import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

// Small UI primitives for the block view's own chrome. They carry only `ob-` classes (styled in
// blocks.css) so the block view renders correctly without the desktop app's global stylesheet.

export function ObButton({
  active,
  label,
  onClick,
  children,
}: {
  active?: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <button
      type="button"
      className={`ob-btn${active ? " is-active" : ""}`}
      title={label}
      aria-label={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}>
      {children}
    </button>
  );
}

export interface ObOption {
  value: string;
  label: string;
  style?: React.CSSProperties;
}

export function ObDropdown({
  value,
  options,
  onChange,
  width = 140,
  ariaLabel,
}: {
  value: string;
  options: ObOption[];
  onChange: (value: string) => void;
  width?: number;
  ariaLabel: string;
}): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent): void => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const current = options.find((o) => o.value === value);
  return (
    <div className="ob-dropdown" ref={root} style={{ width }}>
      <button
        type="button"
        className="ob-dropdown-trigger"
        aria-label={ariaLabel}
        aria-expanded={open}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((o) => !o)}>
        <span className="ob-dropdown-label">{current?.label ?? value}</span>
        <ChevronDown size={14} strokeWidth={2} />
      </button>
      {open && (
        <div className="ob-dropdown-menu" role="listbox">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              className={`ob-dropdown-item${option.value === value ? " is-selected" : ""}`}
              style={option.style}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}>
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ObColorPopover({
  trigger,
  label,
  colors,
  value,
  onPick,
}: {
  trigger: React.ReactNode;
  label: string;
  colors: string[];
  /** Currently applied colour ('' = none / default). */
  value: string;
  onPick: (color: string) => void;
}): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const same = (a: string, b: string): boolean => !!a && !!b && a.toLowerCase() === b.toLowerCase();
  return (
    <div className="ob-popover-root">
      <ObButton label={label} active={open} onClick={() => setOpen((o) => !o)}>
        {trigger}
      </ObButton>
      {open && (
        <div className="ob-popover">
          {colors.map((c) => (
            <button
              key={c}
              type="button"
              className={`ob-swatch${same(c, value) || (c === colors[0] && value === "") ? " is-selected" : ""}${
                c === "transparent" || c === "default" ? " is-none" : ""
              }`}
              style={{
                background: c === "transparent" ? "var(--ob-surface)" : c === "default" ? "var(--ob-text)" : c,
              }}
              aria-label={c === "default" ? "Default color" : c === "transparent" ? "No color" : c}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPick(c);
                setOpen(false);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

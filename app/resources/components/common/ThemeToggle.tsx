"use client";

import { Moon, Sun } from "lucide-react";
import styles from "./ThemeToggle.module.css";
import { useTheme } from "@resources/hooks/useTheme";
import clsx from "clsx";

export interface ThemeToggleProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  showLabel?: boolean;
}

const sizeClass = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
  lg: styles.sizeLg,
};

export const ThemeToggle = ({ size = "md", className = "", showLabel = false }: ThemeToggleProps) => {
  const { darkMode, toggleTheme, isLoading } = useTheme();

  if (isLoading) {
    return <div className={clsx(styles.skeleton, sizeClass[size], className)} />;
  }

  return (
    <div className={styles.row}>
      <button
        onClick={toggleTheme}
        aria-label={`Switch to ${darkMode ? "light" : "dark"} mode`}
        className={clsx(styles.button, sizeClass[size], className)}>
        {darkMode ? (
          <Sun size={18} className={styles.icon} aria-hidden="true" />
        ) : (
          <Moon size={18} className={styles.icon} aria-hidden="true" />
        )}
      </button>
      {showLabel && <span className={styles.label}>{darkMode ? "Dark" : "Light"}</span>}
    </div>
  );
};

"use client";

import { Moon, Sun } from "lucide-react";
import styles from "./ThemeToggle.module.css";
import { useTheme } from "@resources/hooks/useTheme";

export default function ThemeToggle() {
  const { darkMode, toggleTheme, isLoading } = useTheme();

  if (isLoading) return <span style={{ width: 34, height: 34, display: "inline-block", flexShrink: 0 }} />;

  return (
    <button
      onClick={toggleTheme}
      aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
      className={styles.button}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 34,
        height: 34,
        border: "none",
        background: "transparent",
        cursor: "pointer",
        padding: 0,
        flexShrink: 0,
      }}>
      {darkMode ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}

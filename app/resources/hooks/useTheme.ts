"use client";

import { useTheme as useNextTheme } from "next-themes";
import { useSyncExternalStore } from "react";

export interface UseThemeReturn {
  darkMode: boolean;
  isLoading: boolean;
  toggleTheme: () => void;
  setTheme: (theme: "light" | "dark" | "system") => void;
}

const subscribe = () => () => {};

export const useTheme = (): UseThemeReturn => {
  const { resolvedTheme, setTheme } = useNextTheme();
  // False on the server and during hydration, true afterwards, without an effect-driven re-render.
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  const darkMode = mounted ? resolvedTheme === "dark" : false;

  return {
    darkMode,
    isLoading: !mounted,
    toggleTheme: () => setTheme(darkMode ? "light" : "dark"),
    setTheme,
  };
};

"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { THEME_STORAGE_KEY, applyTheme, type ThemeMode } from "./theme";
import { getMeStats, updateThemePreference } from "./api";

type ThemeContextValue = {
  mode: ThemeMode;
  resolved: "light" | "dark";
  setMode: (mode: ThemeMode) => void;
  cycleMode: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredMode(): ThemeMode {
  if (typeof window === "undefined") return "system";
  const value = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (value === "light" || value === "dark" || value === "system") return value;
  return "system";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [resolved, setResolved] = useState<"light" | "dark">("light");

  useEffect(() => {
    const initial = readStoredMode();
    setModeState(initial);
    applyTheme(initial);
    setResolved(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (mode === "system") {
        applyTheme("system");
        setResolved(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mode]);

  useEffect(() => {
    getMeStats()
      .then((stats) => {
        if (stats && stats.themeMode !== "system") {
          setModeState(stats.themeMode);
          applyTheme(stats.themeMode);
          window.localStorage.setItem(THEME_STORAGE_KEY, stats.themeMode);
          setResolved(stats.themeMode === "dark" ? "dark" : "light");
        }
      })
      .catch(() => {});
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    applyTheme(next);
    setResolved(next === "dark" || (next === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light");
    void updateThemePreference(next);
  }, []);

  const api = useMemo<ThemeContextValue>(
    () => ({
      mode,
      resolved,
      setMode,
      cycleMode: () => {
        const order: ThemeMode[] = ["light", "dark", "system"];
        const index = order.indexOf(mode);
        const next = order[(index + 1) % order.length];
        setMode(next);
      },
    }),
    [mode, resolved, setMode]
  );

  return <ThemeContext.Provider value={api}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("ThemeProvider missing");
  return ctx;
}
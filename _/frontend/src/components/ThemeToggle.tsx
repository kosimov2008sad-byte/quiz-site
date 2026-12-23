"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/lib/theme-context";
import type { ThemeMode } from "@/lib/theme";

const options: { value: ThemeMode; label: string }[] = [
  { value: "light", label: "Светлая" },
  { value: "dark", label: "Тёмная" },
  { value: "system", label: "Системная" },
];

type ThemeToggleProps = {
  /** В шапке (тёмный фон), в т.ч. мобильное меню */
  variant?: "header" | "surface";
};

export function ThemeToggle({ variant = "header" }: ThemeToggleProps) {
  const { mode, setMode } = useTheme();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const onDarkChrome = variant === "header" || variant === "surface";

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const triggerClass = onDarkChrome
    ? "theme-toggle-trigger inline-flex items-center gap-2 rounded-md border border-white/35 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
    : "theme-toggle-trigger inline-flex items-center gap-2 rounded-md border border-line bg-card px-3 py-2 text-sm font-semibold text-ink hover:bg-soft";

  const menuClass = onDarkChrome
    ? "absolute z-50 mt-1 min-w-[9.5rem] overflow-hidden rounded-md border border-white/25 bg-[#1a1f1c] py-1 shadow-[0_8px_24px_rgb(0_0_0/50%)]"
    : "absolute z-50 mt-1 min-w-[9.5rem] overflow-hidden rounded-md border border-line bg-card py-1 shadow-[var(--shadow)]";

  const menuPos = variant === "surface" ? "left-0" : "right-0";

  return (
    <div ref={rootRef} className={`relative ${variant === "surface" ? "w-full max-w-xs" : ""}`}>
      <button
        type="button"
        className={`${triggerClass} ${variant === "surface" ? "w-full justify-between" : ""}`}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="Тема оформления"
        onClick={() => setOpen((v) => !v)}
      >
        <span>Тема</span>
        <span className="text-[9px] leading-none opacity-75" aria-hidden>
          ▼
        </span>
      </button>
      {open ? (
        <div role="listbox" aria-label="Выбор темы" className={`${menuClass} ${menuPos}`}>
          {options.map((o) => {
            const active = mode === o.value;
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={active}
                className={
                  onDarkChrome
                    ? `block w-full px-3 py-2 text-left text-sm text-white ${active ? "bg-white/15 font-semibold" : "hover:bg-white/10"}`
                    : `block w-full px-3 py-2 text-left text-sm text-ink ${active ? "bg-soft font-semibold" : "hover:bg-soft/80"}`
                }
                onClick={() => {
                  setMode(o.value);
                  setOpen(false);
                }}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
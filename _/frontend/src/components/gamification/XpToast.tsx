"use client";

import { createContext, useCallback, useContext, useState } from "react";

type Toast = { id: number; amount: number; message?: string };

const XpToastContext = createContext<((amount: number, message?: string) => void) | null>(null);

export function XpToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);

  const push = useCallback((amount: number, message?: string) => {
    const id = Date.now();
    setItems((prev) => [...prev, { id, amount, message }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  return (
    <XpToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 flex-col gap-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-full bg-lime px-5 py-2 text-sm font-extrabold text-ink shadow-lg"
          >
            +{item.amount} XP {item.message ? `· ${item.message}` : ""}
          </div>
        ))}
      </div>
    </XpToastContext.Provider>
  );
}

export function useXpToast() {
  const ctx = useContext(XpToastContext);
  if (!ctx) throw new Error("XpToastProvider missing");
  return ctx;
}
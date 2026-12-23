"use client";

import { useState } from "react";

export function formatPin(pin: string) {
  const d = pin.replace(/\D/g, "").slice(0, 6);
  if (d.length <= 3) return d;
  return `${d.slice(0, 3)} ${d.slice(3)}`;
}

type Props = {
  pin: string;
  title?: string;
  variant?: "dark" | "light" | "compact";
  className?: string;
};

export function PinCodeCard({ pin, title = "Код для участников", variant = "light", className = "" }: Props) {
  const [copied, setCopied] = useState(false);
  const formatted = formatPin(pin);

  async function copy() {
    try {
      await navigator.clipboard.writeText(pin.replace(/\s/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  if (variant === "dark") {
    return (
      <div className={`rounded-[24px] bg-header p-6 text-white ${className}`}>
        <p className="text-sm text-white/70">{title}</p>
        <p className="mt-3 font-mono text-4xl font-extrabold tracking-[0.25em] text-teal">{formatted}</p>
        <button type="button" onClick={copy} className="mt-4 w-full rounded-xl bg-teal py-3 font-bold text-ink">
          {copied ? "Скопировано!" : "Скопировать PIN"}
        </button>
      </div>
    );
  }

  if (variant === "compact") {
    return (
      <div className={`flex items-center justify-between gap-3 rounded-2xl border border-line bg-mint px-4 py-3 ${className}`}>
        <span className="font-mono text-xl font-extrabold text-deep">{formatted}</span>
        <button type="button" onClick={copy} className="shrink-0 rounded-lg bg-teal px-3 py-1.5 text-sm font-bold text-ink">
          {copied ? "OK" : "Копировать"}
        </button>
      </div>
    );
  }

  return (
    <div className={`rounded-[28px] border-2 border-teal bg-card p-6 ${className}`}>
      <p className="text-xs font-bold tracking-wide text-teal">PIN-ДОСТУП</p>
      <h3 className="mt-2 text-lg font-bold text-ink">{title}</h3>
      <p className="mt-1 text-sm text-muted">
        Код нужен участникам, чтобы открыть опубликованный квиз на странице «Войти по PIN» — без поиска в каталоге.
        До публикации код ещё не действует.
      </p>
      <p className="mt-5 text-center font-mono text-5xl font-extrabold tracking-[0.2em] text-ink">{formatted}</p>
      <button type="button" onClick={copy} className="mt-5 w-full rounded-xl bg-header py-3 font-bold text-white">
        {copied ? "Скопировано в буфер" : "Скопировать код"}
      </button>
    </div>
  );
}
"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { ThemeToggle } from "@/components/ThemeToggle";

type Mode = "public" | "author" | "play";

export function Shell({
  mode = "public",
  playTitle,
  children,
}: {
  mode?: Mode;
  playTitle?: string;
  children: React.ReactNode;
}) {
  const { user, ready } = useAuth();
  const [open, setOpen] = useState(false);
  const account = ready ? user : null;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-header text-white">
        <div className="mx-auto flex h-[72px] w-full max-w-[1180px] items-center gap-6 px-4">
          <Link href="/" className="flex shrink-0 items-center">
            <Image
              src="/logo-vr-concept.png"
              alt="VR Concept — Virtual Prototyping"
              width={200}
              height={40}
              className="h-9 w-auto md:h-10"
              priority
            />
          </Link>
          {mode === "play" ? (
            <div className="flex-1 text-center text-sm text-white/80">{playTitle}</div>
          ) : mode === "author" ? (
            <nav className="hidden flex-1 items-center justify-center gap-7 text-sm md:flex">
              <Nav href="/author">Обзор</Nav>
              <Nav href="/events">Мероприятия</Nav>
              <Nav href="/author/quizzes">Мои квизы</Nav>
              <Nav href="/author/templates">Шаблоны</Nav>
            </nav>
          ) : (
            <nav className="hidden flex-1 items-center justify-center gap-7 text-sm md:flex">
              <Nav href="/">Мероприятия</Nav>
              <Nav href="/leaderboard">Рейтинг</Nav>
              <Nav href="/how">Как играть</Nav>
              <Nav href="/help">Помощь</Nav>
            </nav>
          )}
          <div className="ml-auto hidden items-center gap-3 md:flex">
            <ThemeToggle />
            {mode === "play" ? (
              <span className="rounded-full bg-white/10 px-3 py-1 text-sm">{account?.nickname ?? "Гость"}</span>
            ) : mode === "author" ? (
              <>
                <span className="text-sm text-white/80">{account ? `${account.name} · Автор` : "Автор"}</span>
                <Link href="/cabinet" className="rounded-full bg-lime px-4 py-2 text-sm font-semibold text-ink">
                  Кабинет участника
                </Link>
              </>
            ) : (
              <>
                {account ? (
                  <Link href="/cabinet" className="text-sm">
                    {account.nickname}
                  </Link>
                ) : (
                  <Link href="/auth" className="text-sm">
                    Войти
                  </Link>
                )}
                <Link href="/pin" className="rounded-full bg-teal px-4 py-2 text-sm font-semibold text-ink">
                  Войти по PIN
                </Link>
              </>
            )}
          </div>
          <button className="ml-auto rounded-lg border border-white/20 px-3 py-1 text-sm md:hidden" onClick={() => setOpen((value) => !value)}>
            Меню
          </button>
        </div>
        {open && mode !== "play" && (
          <div className="space-y-3 border-t border-white/10 px-4 py-4 text-sm md:hidden">
            {mode === "author" ? (
              <>
                <Link href="/author" onClick={() => setOpen(false)}>Обзор</Link>
                <Link className="block" href="/author?section=quizzes" onClick={() => setOpen(false)}>Мои квизы</Link>
                <Link className="block" href="/cabinet" onClick={() => setOpen(false)}>Кабинет участника</Link>
              </>
            ) : (
              <>
                <Link className="block" href="/" onClick={() => setOpen(false)}>Мероприятия</Link>
                <Link className="block" href="/leaderboard" onClick={() => setOpen(false)}>Рейтинг</Link>
                <Link className="block" href="/how" onClick={() => setOpen(false)}>Как играть</Link>
                <Link className="block" href="/help" onClick={() => setOpen(false)}>Помощь</Link>
                <Link className="block" href={account ? "/cabinet" : "/auth"} onClick={() => setOpen(false)}>
                  {account ? account.nickname : "Войти"}
                </Link>
                <Link className="inline-block rounded-full bg-teal px-4 py-2 font-semibold text-ink" href="/pin" onClick={() => setOpen(false)}>
                  Войти по PIN
                </Link>
                <div className="pt-2">
                  <ThemeToggle variant="surface" />
                </div>
              </>
            )}
          </div>
        )}
      </header>
      <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 py-8">{children}</main>
      {mode !== "play" && (
        <footer className="bg-header text-white">
          <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-6 px-4 py-8 md:flex-row md:items-start md:justify-between">
            <div>
              <div className="font-extrabold tracking-wide">VR CONCEPT</div>
              <p className="mt-3 text-sm text-white/60">© 2026 VR Concept. Знания объединяют. Участие бесплатно.</p>
            </div>
            <div className="flex gap-6 text-sm text-white/80">
              <Link href="/help">Помощь</Link>
              <Link href="/privacy">Конфиденциальность</Link>
              <Link href="/rules">Правила</Link>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}

function Nav({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  // Проверяем, совпадает ли текущий путь с ссылкой (для главной "/" проверяем точное совпадение)
  const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <Link 
      href={href} 
      className={`transition ${isActive ? "text-teal font-bold" : "text-white/80 hover:text-teal"}`}
    >
      {children}
    </Link>
  );
}

export function Cover({ className = "" }: { className?: string }) {
  return <div className={`rounded-2xl bg-cover ${className}`} />;
}

export function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm">
      <span className="mb-2 block font-medium">{label}</span>
      <input
        {...props}
        className="w-full rounded-xl border border-line bg-card px-4 py-3 outline-none focus:border-teal"
      />
    </label>
  );
}
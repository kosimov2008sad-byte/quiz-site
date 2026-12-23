"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Shell } from "@/components/Shell";
import { createQuiz, type QuizMode } from "@/lib/api";

export default function NewQuizPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [mode, setMode] = useState<QuizMode>("LIVE");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const r = await createQuiz({ title, description, mode });
      if ("quizId" in r) router.push(`/author/quizzes/${r.quizId}`);
      else setError(r.error);
    });
  }

  return (
    <Shell mode="author">
      <Link href="/author/quizzes" className="text-sm text-muted hover:text-teal">
        ← Мои квизы
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <form onSubmit={submit} className="rounded-[28px] bg-card p-8 md:p-10">
          <p className="text-xs font-bold tracking-[0.16em] text-teal">ШАГ 1 ИЗ 3</p>
          <h1 className="mt-3 text-4xl font-extrabold tracking-tight">Создание квиза</h1>
          <p className="mt-2 max-w-lg text-muted">Название, формат и описание. На следующем шаге добавите вопросы и получите PIN.</p>

          <label className="mt-8 block text-sm font-semibold">
            Название квиза *
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: Мир виртуальной реальности"
              className="mt-2 w-full rounded-xl border border-line px-4 py-3 text-lg font-semibold outline-none focus:border-teal"
              required
              minLength={3}
            />
          </label>

          <label className="mt-5 block text-sm font-semibold">
            Описание
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="Коротко: о чём квиз и для кого он"
              className="mt-2 w-full rounded-xl border border-line px-4 py-3 outline-none focus:border-teal"
            />
          </label>

          <div className="mt-8">
            <p className="text-sm font-semibold">Формат проведения</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <FormatCard
                active={mode === "LIVE"}
                onClick={() => setMode("LIVE")}
                title="Быстрый квиз"
                text="PIN-код, таймер на вопрос, как на живой игре"
              />
              <FormatCard
                active={mode === "SELF_PACED"}
                onClick={() => setMode("SELF_PACED")}
                title="Самостоятельный"
                text="Свой темп, дедлайн и лимит попыток"
              />
            </div>
          </div>

          {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={isPending}
            className="mt-8 w-full rounded-xl bg-teal py-4 text-lg font-bold text-ink disabled:opacity-50 sm:w-auto sm:px-12"
          >
            {isPending ? "Создаём…" : "Далее: добавить вопросы →"}
          </button>
        </form>

        <aside className="space-y-4">
          <div className="rounded-[28px] bg-header p-6 text-white">
            <h2 className="text-xl font-bold">Как это работает</h2>
            <ol className="mt-4 space-y-3 text-sm text-white/80">
              <li>1. Задайте название и формат</li>
              <li>2. Добавьте вопросы и баллы</li>
              <li>3. Опубликуйте и поделитесь PIN</li>
            </ol>
          </div>
          <div className="rounded-[28px] border border-line bg-card p-6 text-sm text-muted">
            После создания вы получите <strong className="text-ink">6-значный PIN</strong> — участники введут его на главной странице.
          </div>
        </aside>
      </div>
    </Shell>
  );
}

function FormatCard({
  active,
  onClick,
  title,
  text,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  text: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border-2 p-5 text-left transition ${
        active ? "border-teal bg-mint" : "border-line bg-soft hover:border-gray-300"
      }`}
    >
      <p className="font-bold text-ink">{title}</p>
      <p className="mt-1 text-sm text-muted">{text}</p>
    </button>
  );
}
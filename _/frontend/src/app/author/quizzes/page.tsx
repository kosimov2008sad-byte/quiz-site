"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Shell } from "@/components/Shell";
import { PinCodeCard } from "@/components/PinCodeCard";
import { deleteQuiz, listAuthorQuizzes, publishQuiz, type QuizMode } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

type QuizCard = {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  mode?: QuizMode;
  pin?: string | null;
  _count?: { questions: number };
};

export default function MyQuizzesPage() {
  const { user, ready } = useAuth();
  const [quizzes, setQuizzes] = useState<QuizCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  async function loadQuizzes(authorId: string) {
    try {
      const result = await listAuthorQuizzes(authorId);
      setQuizzes("error" in result ? [] : result.quizzes);
    } catch (e) {
      console.error(e);
      setQuizzes([]);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (!ready || !user) return;
    void loadQuizzes(user.id);
  }, [ready, user]);

  function handlePublish(quizId: string) {
    startTransition(async () => {
      const r = await publishQuiz(quizId);
      if ("success" in r) {
        if (user) void loadQuizzes(user.id);
      } else alert(r.error);
    });
  }

  function handleDelete(quizId: string, quizTitle: string) {
    if (!confirm(`Удалить квиз «${quizTitle}»? Это действие нельзя отменить.`)) return;
    startTransition(async () => {
      const r = await deleteQuiz(quizId);
      if ("success" in r) {
        if (user) void loadQuizzes(user.id);
      } else alert(r.error);
    });
  }

  return (
    <Shell mode="author">
      <div className="mb-8 mt-4 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-ink">Мои квизы</h1>
          <p className="mt-1 text-muted">
            Сохраните вопросы → нажмите «Опубликовать» → участники смогут пройти по PIN или ссылке.
          </p>
        </div>
        <Link href="/author/quizzes/new" className="rounded-xl bg-teal px-5 py-3 font-bold text-ink hover:opacity-90">
          + Создать квиз
        </Link>
      </div>

      {isLoading ? (
        <p className="text-muted">Загрузка…</p>
      ) : quizzes.length === 0 ? (
        <div className="rounded-2xl border border-line bg-card p-8 text-center">
          <p className="mb-4 text-muted">У вас пока нет квизов.</p>
          <Link href="/author/quizzes/new" className="inline-block rounded-xl bg-teal px-6 py-3 font-bold text-ink">
            Создать первый квиз
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((quiz) => (
            <article key={quiz.id} className="flex flex-col justify-between rounded-2xl border border-line bg-card p-6">
              <div>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-yellow-100 px-3 py-1 text-xs font-bold text-yellow-800">
                    {quiz.status === "DRAFT" ? "Черновик" : "Опубликован"}
                  </span>
                  <span className="rounded-full bg-soft px-3 py-1 text-xs font-bold text-ink">
                    {quiz.mode === "SELF_PACED" ? "Самостоятельный" : "Быстрый"}
                  </span>
                </div>
                <h3 className="mt-3 text-xl font-bold text-ink">{quiz.title}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{quiz.description || "Без описания"}</p>
                <p className="mt-2 text-sm text-muted">Вопросов: {quiz._count?.questions ?? "—"}</p>
                {quiz.pin && <PinCodeCard pin={quiz.pin} variant="compact" className="mt-3" />}
              </div>
              <div className="mt-6 space-y-2">
                <div className="flex gap-2">
                  <Link href={`/author/quizzes/${quiz.id}`} className="flex-1 rounded-xl bg-soft py-2 text-center font-bold text-ink hover:bg-gray-200">
                    Редактировать
                  </Link>
                  <Link href={`/play/${quiz.id}?preview=author`} className="flex-1 rounded-xl bg-teal py-2 text-center font-bold text-ink hover:opacity-90">
                    Пройти
                  </Link>
                </div>
                {quiz.status === "DRAFT" && (
                  <button
                    type="button"
                    disabled={isPending || (quiz._count?.questions ?? 0) < 1}
                    onClick={() => handlePublish(quiz.id)}
                    className="w-full rounded-xl bg-header py-2 font-bold text-white disabled:opacity-50"
                  >
                    Опубликовать
                  </button>
                )}
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleDelete(quiz.id, quiz.title)}
                  className="w-full rounded-xl border border-red-200 py-2 text-sm font-bold text-red-600 hover:bg-red-50"
                >
                  Удалить квиз
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

    </Shell>
  );
}
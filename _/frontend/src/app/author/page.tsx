"use client";

import { useEffect, useState } from "react";
import { Shell } from "@/components/Shell";
import Link from "next/link";
import {
  getAuthorStats,
  getQuizAttempts,
  listAuthorQuizzes,
  type AuthorQuiz,
  type AuthorStats,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function AuthorDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<AuthorStats | null>(null);
  const [quizzes, setQuizzes] = useState<AuthorQuiz[]>([]);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    const authorId = user.id;
    let cancelled = false;
    async function load() {
      setState("loading");
      const [statsResult, quizzesResult] = await Promise.all([
        getAuthorStats(),
        listAuthorQuizzes(authorId),
      ]);
      if (cancelled) return;
      if ("error" in statsResult) {
        setError(statsResult.error);
        setState("error");
        return;
      }
      if ("error" in quizzesResult) {
        setError(quizzesResult.error);
        setState("error");
        return;
      }
      setStats(statsResult.stats);
      setQuizzes(quizzesResult.quizzes);
      const featured = quizzesResult.quizzes[0];
      if (cancelled) return;
      if (featured) {
        const rows = await getQuizAttempts(featured.id);
        if (cancelled) return;
        setAttempts(Array.isArray(rows) ? rows : []);
      } else {
        setAttempts([]);
      }
      setState("ready");
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [user]);

  return (
    <Shell mode="author">
      <div className="flex items-center justify-between mt-4 mb-8">
        <div>
          <h1 className="text-3xl font-extrabold">Всё готово к игре?</h1>
          <p className="mt-1 text-muted">Мероприятия, заявки и живые сессии — в одном месте.</p>
        </div>
      </div>

      {state === "error" && (
        <div className="mb-6 rounded-2xl border border-line bg-card p-5">
          <p className="font-bold">Не удалось загрузить статистику</p>
          <p className="mt-1 text-sm text-muted">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard
          value={state === "loading" || !stats ? "…" : String(stats.quizzesCreated)}
          label="созданных квизов"
        />
        <StatCard
          value={state === "loading" || !stats ? "…" : String(stats.completions)}
          label="прохождений"
        />
        <div className="bg-lime p-5 rounded-2xl">
          <div className="text-3xl font-extrabold">
            {state === "loading" || !stats ? "…" : stats.averageScore == null ? "—" : String(stats.averageScore)}
          </div>
          <div className="text-sm">средний балл</div>
        </div>
        <div className="bg-teal p-5 rounded-2xl text-ink">
          <div className="text-3xl font-extrabold">
            {state === "loading" || !stats ? "…" : String(stats.published)}
          </div>
          <div className="text-sm">опубликованных квизов</div>
        </div>
      </div>

      {/* Таблица мероприятий */}
      <div className="bg-card rounded-2xl border border-line overflow-hidden mb-8">
        <div className="p-6 border-b border-line flex justify-between items-center">
          <h2 className="text-xl font-bold">Мои мероприятия</h2>
          <Link href="/author/quizzes" className="text-sm font-bold text-teal hover:underline">Все мероприятия →</Link>
        </div>
        <table className="w-full text-left border-collapse">
          <thead className="bg-header text-white text-xs uppercase">
            <tr>
              <th className="p-4 font-medium">Мероприятие</th>
              <th className="p-4 font-medium">Дата / Дедлайн</th>
              <th className="p-4 font-medium">Участники</th>
              <th className="p-4 font-medium">Статус</th>
              <th className="p-4 font-medium">Действие</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {state === "loading" && (
              <tr>
                <td className="p-4 text-muted" colSpan={5}>Загрузка квизов…</td>
              </tr>
            )}
            {state === "ready" && quizzes.length === 0 && (
              <tr>
                <td className="p-4" colSpan={5}>
                  Пока нет квизов. Создайте первый в разделе «Мои квизы».
                </td>
              </tr>
            )}
            {quizzes.map((quiz, index) => (
              <tr key={quiz.id} className={index === 0 ? "border-b border-line bg-[#F2FBF7]" : "border-b border-line"}>
                <td className="p-4">
                  <div className="font-bold">{quiz.title}</div>
                  <div className="text-muted">
                    {quiz.mode === "SELF_PACED" ? "Самостоятельный тест" : "Живой квиз"}
                    {quiz.pin ? ` · PIN ${quiz.pin}` : ""}
                  </div>
                </td>
                <td className="p-4">{formatQuizDate(quiz)}</td>
                <td className="p-4">{quiz._count?.attempts ?? 0}</td>
                <td className="p-4">
                  <span className={quiz.status === "PUBLISHED" ? "bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-bold" : "bg-gray-200 text-gray-700 px-3 py-1 rounded-full text-xs font-bold"}>
                    {quiz.status === "PUBLISHED" ? "Опубликован" : "Черновик"}
                  </span>
                </td>
                <td className="p-4">
                  <Link href={`/author/quizzes/${quiz.id}`} className="inline-block bg-teal text-ink px-4 py-2 rounded-lg font-bold">
                    Управлять
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <FeaturedQuiz quiz={quizzes[0] ?? null} attempts={attempts} loading={state === "loading"} />

      <div className="bg-card rounded-2xl border border-line p-6">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h2 className="text-2xl font-extrabold">Заявки команд</h2>
            <p className="text-sm text-muted mt-1">Закрытый турнир по приглашению · 3–5 человек в команде</p>
          </div>
          <span className="bg-soft px-3 py-1 rounded-full text-xs font-bold">0 ждут проверки</span>
        </div>
        <div className="rounded-xl border border-line p-4 text-sm text-muted">
          Заявок пока нет. Когда команды подадут заявку, они появятся в этом списке.
        </div>
      </div>
    </Shell>
  );
}

type AttemptRow = {
  id: string;
  score: number;
  correctCount?: number;
  totalQuestions?: number;
  user?: { nickname?: string; name?: string };
};

function FeaturedQuiz({
  quiz,
  attempts,
  loading,
}: {
  quiz: AuthorQuiz | null;
  attempts: AttemptRow[];
  loading: boolean;
}) {
  return (
    <div className="bg-card rounded-2xl border border-line p-6 mb-8">
      <div className="flex justify-between items-start mb-4 gap-4">
        <div>
          <h2 className="text-2xl font-extrabold">{quiz ? quiz.title : "Последний квиз"}</h2>
          <p className="text-sm text-muted mt-1">
            {quiz
              ? `${quiz.mode === "SELF_PACED" ? "Самостоятельный тест" : "Живой квиз"}${quiz.pin ? ` · PIN ${quiz.pin}` : ""} · ${formatQuizDate(quiz)}`
              : "Здесь появится квиз, который вы создадите"}
          </p>
        </div>
        {quiz ? (
          <Link href={`/author/quizzes/${quiz.id}`} className="bg-teal text-ink px-5 py-2 rounded-xl font-bold">
            Открыть
          </Link>
        ) : null}
      </div>
      <div className="flex flex-col md:flex-row gap-8">
        <div className="flex-1">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-lg">Завершённые прохождения · {loading ? "…" : attempts.length}</h3>
          </div>
          {attempts.length === 0 ? (
            <div className="rounded-xl border border-line p-4 text-sm text-muted">
              Пока никто не завершил этот квиз.
            </div>
          ) : (
            <div className="space-y-3">
              {attempts.map((attempt) => (
                <div key={attempt.id} className="flex justify-between items-center p-3 border border-line rounded-xl">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-gray-200 rounded-lg" />
                    <span className="text-sm font-medium">{attempt.user?.nickname || attempt.user?.name || "Участник"}</span>
                  </div>
                  <span className="text-sm font-bold">{attempt.score} баллов</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="w-full md:w-80 bg-soft p-5 rounded-xl h-fit">
          <h3 className="font-bold mb-2">Параметры</h3>
          <ul className="text-sm text-muted space-y-2">
            <li>Вопросов: {quiz?._count?.questions ?? "—"}</li>
            <li>Попыток в базе: {quiz?._count?.attempts ?? 0}</li>
            <li>Статус: {quiz ? (quiz.status === "PUBLISHED" ? "Опубликован" : "Черновик") : "—"}</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div className="bg-card p-5 rounded-2xl border border-line">
      <div className="text-3xl font-extrabold">{value}</div>
      <div className="text-sm text-muted">{label}</div>
    </div>
  );
}

function formatQuizDate(quiz: AuthorQuiz) {
  if (quiz.deadlineAt) {
    const date = new Date(quiz.deadlineAt);
    if (!Number.isNaN(date.getTime())) {
      return `До ${date.toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`;
    }
  }
  const created = new Date(quiz.createdAt);
  if (Number.isNaN(created.getTime())) return "Дата не указана";
  return created.toLocaleString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}
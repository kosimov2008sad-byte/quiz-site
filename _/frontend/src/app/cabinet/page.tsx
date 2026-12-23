"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useState, useEffect, useTransition } from "react";
import { Shell } from "@/components/Shell";
import { teamMembers, events } from "@/lib/data";
import {
  getMyAchievements,
  getMeStats,
  getUserHistory,
  type AchievementItem,
  type ApiUser,
  type HistoryItem,
  type UserStats,
} from "@/lib/api";
import { LevelProgressCard } from "@/components/gamification/LevelProgress";
import { useAuth } from "@/lib/auth-context";

const sections = [
  ["overview", "Обзор"],
  ["events", "Мои мероприятия"],
  ["results", "Результаты"],
  ["achievements", "Достижения"],
  ["team", "Команда"],
  ["profile", "Профиль"],
];

type UserData = ApiUser & { email?: string };

export default function CabinetPage() {
  return (
    <Suspense>
      <Cabinet />
    </Suspense>
  );
}

function Cabinet() {
  const params = useSearchParams();
  const section = params.get("section") || "overview";
  const { user, logout } = useAuth();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [historyState, setHistoryState] = useState<"loading" | "ready" | "error">("loading");
  const [historyError, setHistoryError] = useState("");

  const loadHistory = useCallback(async () => {
    setHistoryState("loading");
    const result = await getUserHistory();
    if ("error" in result) {
      setItems([]);
      setHistoryError(result.error);
      setHistoryState("error");
      return;
    }
    setItems(result.items);
    setHistoryState("ready");
  }, []);

  useEffect(() => {
    void loadHistory();
    void (async () => {
      const [s, a] = await Promise.all([getMeStats(), getMyAchievements()]);
      setStats(s);
      setAchievements(a);
    })();
  }, [loadHistory]);

  if (!user) return <Shell><p>Загрузка кабинета…</p></Shell>;

  return (
    <Shell>
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="rounded-[28px] bg-card p-5">
          <div className="h-16 w-16 rounded-2xl bg-cover bg-gray-200" />
          <h2 className="mt-4 text-2xl font-extrabold">{user.name}</h2>
          <p className="text-sm text-muted">{user.nickname} · Участник</p>
          <div className="mt-4 flex gap-2 overflow-auto lg:flex-col">
            {sections.map(([id, label]) => (
              <Link key={id} href={id === "overview" ? "/cabinet" : `/cabinet?section=${id}`} className={`rounded-xl px-4 py-2 text-sm font-semibold ${section === id ? "bg-header text-white" : ""}`}>
                {label}
              </Link>
            ))}
          </div>
          <Link href="/pin" className="mt-4 block rounded-xl bg-teal py-3 text-center font-bold">
            Войти по PIN
          </Link>
          <p className="mt-3 text-xs text-muted">PIN от ведущего всегда под рукой.</p>
        </aside>
        <section>
          {section === "overview" && (
            <Overview user={user} items={items} historyState={historyState} stats={stats} />
          )}
          {section === "events" && <EventsList />}
          {section === "results" && (
            <ResultsList items={items} state={historyState} error={historyError} onRetry={loadHistory} />
          )}
          {section === "achievements" && <AchievementsList items={achievements} />}
          {section === "team" && <Team />}
          {section === "profile" && <Profile user={user} onLogout={logout} />}
        </section>
      </div>
    </Shell>
  );
}

function Overview({
  user,
  items,
  historyState,
  stats,
}: {
  user: UserData;
  items: HistoryItem[];
  historyState: "loading" | "ready" | "error";
  stats: UserStats | null;
}) {
  const finished = items.filter((item) => item.status === "FINISHED");
  const inProgress = items.find((item) => item.status === "STARTED");
  const latest = finished[0];
  const done = finished.length;
  
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold">Привет, {user.name}!</h1>
          <p className="mt-2 text-muted">Твоя следующая игра уже близко. Готов к новым открытиям?</p>
        </div>
        <span className="text-sm text-muted">18 ноября 2026</span>
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Info value={historyState === "loading" ? "…" : String(done)} label="мероприятий завершено" />
        <Info value={stats ? String(stats.xpTotal) : "…"} label="XP всего" />
        {stats ? (
          <LevelProgressCard progress={stats.progress} />
        ) : (
          <div className="rounded-[24px] bg-header p-5 text-white text-sm">Загрузка прогресса…</div>
        )}
      </div>
      <div className="mt-4 rounded-[28px] border-2 border-teal bg-card p-5 md:flex md:items-center md:gap-5">
        <div className="h-28 w-full rounded-2xl bg-cover bg-gray-200 md:w-40" />
        <div className="mt-4 flex-1 md:mt-0">
          <span className="rounded-full bg-mint px-3 py-1 text-xs font-semibold text-deep">Сегодня · Живой квиз</span>
          <h2 className="mt-3 text-2xl font-extrabold">Мир виртуальной реальности</h2>
          <p className="text-sm text-muted">18 ноября · 15:00 МСК · 12 вопросов · Индивидуально</p>
          <p className="mt-2 text-sm">Ты зарегистрирован. Вход в комнату открыт с 14:50.</p>
        </div>
        <Link href="/room/vr" className="mt-4 inline-block rounded-xl bg-teal px-5 py-3 font-bold md:mt-0">
          Войти в комнату →
        </Link>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <article className="rounded-[28px] bg-card p-5">
          <span className="rounded-full bg-mint px-3 py-1 text-xs font-semibold text-deep">В процессе</span>
          {inProgress ? (
            <>
              <h3 className="mt-3 text-2xl font-extrabold">{inProgress.quizTitle}</h3>
              <p className="text-sm text-muted">{inProgress.totalQuestions} вопросов · попытка начата</p>
              <Link href={`/play/${inProgress.quizId}`} className="mt-4 block rounded-xl bg-teal py-3 text-center font-bold">
                Продолжить
              </Link>
            </>
          ) : (
            <>
              <h3 className="mt-3 text-2xl font-extrabold">Нет незавершённых попыток</h3>
              <p className="text-sm text-muted">Начатый квиз появится здесь, пока вы его не отправите.</p>
            </>
          )}
        </article>
        <article className="rounded-[28px] bg-card p-5">
          <span className="rounded-full bg-soft px-3 py-1 text-xs font-semibold">Последний результат</span>
          {latest ? (
            <>
              <h3 className="mt-3 text-2xl font-extrabold">{latest.quizTitle}</h3>
              <p className="mt-4 text-4xl font-extrabold">{latest.score}</p>
              <p className="text-sm text-muted">{latest.correctCount} из {latest.totalQuestions} верно</p>
              <Link href="/cabinet?section=results" className="mt-6 block rounded-xl border border-line py-3 text-center font-bold">
                Вся история
              </Link>
            </>
          ) : (
            <>
              <h3 className="mt-3 text-2xl font-extrabold">Результатов ещё нет</h3>
              <p className="mt-2 text-sm text-muted">После прохождения квиза здесь появится балл.</p>
              <Link href="/" className="mt-6 block rounded-xl border border-line py-3 text-center font-bold">
                Выбрать мероприятие
              </Link>
            </>
          )}
        </article>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <article className="rounded-[28px] bg-card p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-2xl font-extrabold">Команда «Вектор»</h3>
            <span className="rounded-full bg-soft px-3 py-1 text-xs">4 участника</span>
          </div>
          <p className="mt-3 text-sm text-muted">Капитан — Мария К.</p>
          <p className="text-sm">«Инженерный вызов» · Первый этап</p>
          <p className="text-sm text-muted">24 ноября, 12:00 МСК</p>
          <Link href="/cabinet?section=team" className="mt-4 block rounded-xl border border-line py-3 text-center font-bold">Открыть команду</Link>
        </article>
        <article className="rounded-[28px] bg-card p-5">
          <h3 className="text-2xl font-extrabold">Хорошее начало</h3>
          <Achievement n="01" title="Первый финиш" text="Завершён первый квиз" />
          <Achievement n="08" title="Знаток безопасности" text="8 верных ответов из 10" />
          <p className="mt-3 text-sm text-muted">Новые достижения появятся после завершения игр.</p>
        </article>
      </div>
    </div>
  );
}

function EventsList() {
  // Используем моки из вашего data.ts, пока нет таблицы мероприятий
  const mine = events.filter((event) => event.id === "literacy" || event.id === "safety" || event.id === "vr");
  return (
    <div className="space-y-3">
      <h1 className="text-4xl font-extrabold">Мои мероприятия</h1>
      {mine.map((event) => (
        <Link key={event.id} href={event.status === "done" ? `/results/${event.id}` : `/events/${event.id}`} className="block rounded-[24px] bg-card p-5">
          <div className="text-sm text-muted">{event.formatLabel}</div>
          <div className="text-2xl font-extrabold">{event.title}</div>
          <div className="text-sm text-muted">{event.dateLabel}</div>
        </Link>
      ))}
    </div>
  );
}

function ResultsList({
  items,
  state,
  error,
  onRetry,
}: {
  items: HistoryItem[];
  state: "loading" | "ready" | "error";
  error: string;
  onRetry: () => void;
}) {
  return (
    <div>
      <h1 className="text-4xl font-extrabold">Результаты</h1>
      {state === "loading" && (
        <div className="mt-4 space-y-3">
          <div className="h-24 animate-pulse rounded-[24px] bg-card" />
          <div className="h-24 animate-pulse rounded-[24px] bg-card" />
        </div>
      )}
      {state === "error" && (
        <div className="mt-4 rounded-[24px] bg-card p-6">
          <p className="font-bold">Не удалось загрузить историю</p>
          <p className="mt-2 text-sm text-muted">{error}</p>
          <button onClick={onRetry} className="mt-4 rounded-xl bg-teal px-5 py-3 font-bold">
            Повторить
          </button>
        </div>
      )}
      {state === "ready" && items.length === 0 && (
        <div className="mt-4 rounded-[24px] border border-line bg-card p-6">
          <p className="text-muted">Нет завершённых квизов.</p>
          <Link href="/" className="mt-4 inline-block rounded-xl bg-teal px-5 py-3 font-bold text-ink">
            На главную
          </Link>
        </div>
      )}
      {state === "ready" && items.length > 0 && (
        <div className="mt-4 space-y-3">
          {items.map((item) => (
            <article key={item.id} className="rounded-[24px] bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b>{item.quizTitle}</b>
                <span className="rounded-full bg-mint px-3 py-1 text-xs font-semibold text-deep">
                  {statusLabel(item.status)}
                </span>
              </div>
              <p className="mt-2 text-sm text-muted">
                {item.status === "FINISHED" ? `${item.score} баллов` : "Баллы появятся после завершения"}
                {" · "}
                {item.correctCount} из {item.totalQuestions}
                {" · "}
                {item.mode === "SELF_PACED" ? "Самостоятельный тест" : "Живой квиз"}
              </p>
              <p className="text-sm text-muted">{formatWhen(item.finishedAt ?? item.startedAt)}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function statusLabel(status: HistoryItem["status"]) {
  if (status === "FINISHED") return "Завершён";
  if (status === "EXPIRED") return "Дедлайн истёк";
  return "В процессе";
}

function formatWhen(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("ru-RU", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Team() {
  const [confirmed, setConfirmed] = useState(true);
  return (
    <div className="rounded-[28px] bg-card p-6">
      <h1 className="text-4xl font-extrabold">Команда «Вектор»</h1>
      <p className="mt-2 text-muted">Инженерный вызов · капитан Мария К. · подтверждение до 23 ноября, 18:00 МСК.</p>
      <div className="mt-6 space-y-3">
        {teamMembers.map((member) => (
          <div key={member.name} className="flex items-center justify-between rounded-2xl bg-soft px-4 py-3">
            <span>{member.name}{member.you ? " · ты" : ""}</span>
            <span className="text-sm text-muted">{member.role}</span>
          </div>
        ))}
      </div>
      <button onClick={() => setConfirmed(true)} className="mt-6 rounded-xl bg-teal px-5 py-3 font-bold">
        {confirmed ? "Участие подтверждено" : "Подтвердить участие"}
      </button>
    </div>
  );
}

function Profile({ user, onLogout }: { user: UserData; onLogout: () => Promise<void> }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [news, setNews] = useState(false);

  function handleLogout() {
    startTransition(async () => {
      await onLogout();
      router.push("/");
      router.refresh();
    });
  }

  return (
    <div className="rounded-[28px] bg-card p-6">
      <h1 className="text-4xl font-extrabold">Профиль</h1>
      <p className="mt-4">Имя: {user.name}</p>
      <p>Псевдоним: {user.nickname}</p>
      <p>Роль в системе: {user.role}</p>
      
      <label className="mt-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={news} onChange={(event) => setNews(event.target.checked)} className="accent-teal" />
        Хочу получать новости мероприятий (пока не работает)
      </label>
      
      <div className="mt-6 flex flex-wrap gap-3">
        {user.role === "AUTHOR" || user.role === "ADMIN" ? (
           <Link href="/author" style={{ color: 'white' }} className="rounded-xl bg-header px-4 py-3 font-bold">Кабинет автора</Link>
        ) : null}
        <button onClick={handleLogout} disabled={isPending} className="rounded-xl border border-line px-4 py-3 font-bold disabled:opacity-50">
          {isPending ? "Выход..." : "Выйти"}
        </button>
      </div>
    </div>
  );
}

function Info({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-[24px] bg-card p-5">
      <div className="text-4xl font-extrabold">{value}</div>
      <div className="text-sm text-muted">{label}</div>
    </div>
  );
}

function AchievementsList({ items }: { items: AchievementItem[] }) {
  return (
    <div>
      <h1 className="text-4xl font-extrabold">Достижения</h1>
      <p className="mt-2 text-muted">Бейджи за финиши и активность.</p>
      {items.length === 0 ? (
        <p className="mt-4 text-muted">Пока нет достижений.</p>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {items.map((item) => (
            <article
              key={item.code}
              className={`rounded-[24px] border border-line bg-card p-5 ${item.unlocked ? "" : "opacity-60"}`}
            >
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-lime text-lg font-extrabold">
                  {item.icon}
                </div>
                <div>
                  <div className="font-bold">{item.title}</div>
                  <p className="text-sm text-muted">{item.description}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function Achievement({ n, title, text }: { n: string; title: string; text: string }) {
  return (
    <div className="mt-4 flex items-center gap-3">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-lime font-extrabold">{n}</div>
      <div>
        <div className="font-bold">{title}</div>
        <div className="text-sm text-muted">{text}</div>
      </div>
    </div>
  );
}

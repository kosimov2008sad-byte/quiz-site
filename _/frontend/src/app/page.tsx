"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Shell } from "@/components/Shell";
import { PublicQuizCard } from "@/components/PublicQuizCard";
import { useStore } from "@/lib/store";
import { listPublicQuizzes, lookupPin, type PublicQuiz } from "@/lib/api";
import { markPinVerified } from "@/lib/pin-gate";
import type { EventStatus, GameEvent } from "@/lib/types";

const topics = ["Все темы", "Технологии", "Наука", "Логика", "Безопасность"];

export default function HomePage() {
  const router = useRouter();
  const { allEvents, user } = useStore();
  const [publicQuizzes, setPublicQuizzes] = useState<PublicQuiz[]>([]);
  const [query, setQuery] = useState("");
  const [format, setFormat] = useState("all");
  const [topic, setTopic] = useState("Все темы");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("date");
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [pinPending, startPin] = useTransition();

  const loadPublishedQuizzes = useCallback(async () => {
    const list = await listPublicQuizzes();
    setPublicQuizzes(list);
  }, []);

  useEffect(() => {
    void loadPublishedQuizzes();
  }, [loadPublishedQuizzes]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void loadPublishedQuizzes();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [loadPublishedQuizzes]);

  const filteredQuizzes = useMemo(() => {
    return publicQuizzes.filter((q) => {
      const text = `${q.title} ${q.author?.nickname ?? ""}`.toLowerCase();
      if (query && !text.includes(query.toLowerCase())) return false;
      if (format === "live" && q.mode !== "LIVE") return false;
      if (format === "test" && q.mode !== "SELF_PACED") return false;
      if (format === "team") return false;
      return true;
    });
  }, [publicQuizzes, query, format]);

  const visibleEvents = useMemo(() => {
    const list = allEvents.filter((event) => {
      const text = `${event.title} ${event.organizer}`.toLowerCase();
      if (query && !text.includes(query.toLowerCase())) return false;
      if (format !== "all" && event.format !== format) return false;
      if (topic !== "Все темы" && event.topic !== topic) return false;
      if (status !== "all" && event.status !== status) return false;
      return true;
    });
    return [...list].sort((a, b) =>
      sort === "name" ? a.title.localeCompare(b.title, "ru") : a.sortKey.localeCompare(b.sortKey)
    );
  }, [allEvents, format, query, sort, status, topic]);

  const totalCount = filteredQuizzes.length + visibleEvents.length;

  function enterByPin() {
    const clean = pin.replace(/\s/g, "");
    if (clean.length !== 6) {
      setPinError("Нужны 6 цифр.");
      return;
    }
    setPinError("");
    startPin(async () => {
      const r = await lookupPin(clean);
      if (!("id" in r)) {
        setPinError(r.error);
        return;
      }
      markPinVerified(r.id);
      if (!user) {
        router.push(`/auth?next=/play/${r.id}`);
        return;
      }
      router.push(`/play/${r.id}`);
    });
  }

  return (
    <Shell>
      <section className="grid items-center gap-8 lg:grid-cols-[1.3fr_.8fr]">
        <div>
          <div className="text-xs font-bold tracking-[0.16em] text-teal">ЗНАНИЯ + ИГРА + КОМАНДА</div>
          <h1 className="mt-4 max-w-xl text-5xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">
            Твой следующий ход — узнать больше.
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted">
            Выбирай квиз, проверяй себя и собирай команду.
            <br />
            Здесь играют из любопытства. Участие бесплатно.
          </p>
        </div>
        <div className="grid items-end gap-2 rounded-[28px] bg-header p-6 text-white sm:grid-cols-[1fr_8.75rem]">
          <div>
            <h2 className="text-2xl font-bold">Уже есть приглашение?</h2>
            <p className="mt-2 text-sm text-white/70">Введи PIN от ведущего — и ты в игре.</p>
            <input
              value={pin}
              onChange={(event) => {
                const v = event.target.value.replace(/\D/g, "").slice(0, 6);
                setPin(v.length > 3 ? `${v.slice(0, 3)} ${v.slice(3)}` : v);
                setPinError("");
              }}
              inputMode="numeric"
              placeholder="000 000"
              className="mt-5 w-full rounded-xl bg-card px-4 py-3 text-center font-mono text-xl font-bold tracking-[0.3em] text-ink outline-none"
            />
            {pinError && <p className="mt-2 text-sm text-lime">{pinError}</p>}
            <button
              type="button"
              disabled={pinPending}
              onClick={enterByPin}
              className="mt-3 w-full rounded-xl bg-teal py-3 font-bold text-ink disabled:opacity-50"
            >
              {pinPending ? "Проверка…" : "Войти в игру →"}
            </button>
          </div>
          <Image
            src="/mascots/wave.png"
            alt="Маскот VR Concept в шлеме"
            width={730}
            height={967}
            priority
            className="mx-auto h-40 w-auto object-contain object-bottom sm:h-48"
          />
        </div>
      </section>

      <section className="mt-14">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-4xl font-extrabold tracking-tight">Выбирай интересное</h2>
          <span className="text-sm text-muted">{totalCount} мероприятий</span>
        </div>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Найти по названию или организатору"
          className="mt-6 w-full rounded-2xl border border-line bg-card px-4 py-3 text-ink outline-none placeholder:text-muted"
        />
        <div className="mt-3 grid gap-3 md:grid-cols-4">
          <Select value={format} onChange={setFormat} options={[["all", "Любой формат"], ["live", "Живой квиз"], ["test", "Самостоятельный тест"], ["team", "Командный турнир"]]} />
          <Select value={topic} onChange={setTopic} options={topics.map((item) => [item, item === "Все темы" ? "Любая тема" : item])} />
          <Select value={status} onChange={setStatus} options={[["all", "Любой статус"], ["open", "Регистрация открыта"], ["ready", "Можно начать"], ["invite", "По приглашению"], ["done", "Итоги опубликованы"]]} />
          <Select value={sort} onChange={setSort} options={[["date", "Сначала ближайшие"], ["name", "По названию"]]} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {topics.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTopic(item)}
              className={`rounded-full px-4 py-2 text-sm ${topic === item ? "bg-header text-white" : "bg-card text-ink"}`}
            >
              {item}
            </button>
          ))}
        </div>
        {totalCount === 0 ? (
          <p className="mt-8 rounded-3xl bg-card p-8 text-muted">Ничего не нашлось. Измени фильтр или запрос.</p>
        ) : (
          <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredQuizzes.map((quiz, i) => (
              <PublicQuizCard key={quiz.id} quiz={quiz} index={i} />
            ))}
            {visibleEvents.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-16">
        <h2 className="text-4xl font-extrabold tracking-tight">Начать проще, чем кажется</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {[
            ["01", "Выбери игру", "Найди тему по душе или войди по PIN."],
            ["02", "Присоединяйся", "Зарегистрируйся и дождись начала."],
            ["03", "Проверь себя", "Отвечай, набирай баллы и смотри разбор."],
          ].map(([index, title, text]) => (
            <div key={index}>
              <div className="text-3xl font-extrabold text-teal">{index}</div>
              <h3 className="mt-2 text-xl font-bold">{title}</h3>
              <p className="mt-1 text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </Shell>
  );
}

function EventCard({ event }: { event: GameEvent }) {
  const href =
    event.status === "done"
      ? `/results/${event.id}`
      : event.status === "invite"
        ? `/events/${event.id}`
        : "/pin";
  return (
    <article className="flex flex-col rounded-[28px] border border-line bg-card p-4 text-ink">
      <div className="h-36 rounded-2xl bg-cover" />
      <div className="mt-4 flex items-center justify-between text-sm text-muted">
        <span>{event.formatLabel}</span>
        <span>{event.year}</span>
      </div>
      <h3 className="mt-2 text-2xl font-extrabold leading-tight">{event.title}</h3>
      <p className="mt-3 text-sm font-semibold">{event.dateLabel}</p>
      <p className="text-sm text-muted">{event.details}</p>
      <p className="text-sm text-muted">{event.audience}</p>
      <p className="mt-2 text-sm text-muted">Организатор: {event.organizer}</p>
      <span className={`mt-3 w-fit rounded-full px-3 py-1 text-xs font-semibold ${badgeClass(event.status)}`}>
        {event.statusLabel}
      </span>
      <Link href={href} className={`mt-4 block rounded-xl py-3 text-center font-bold ${event.status === "done" || event.status === "invite" ? "border border-line" : "bg-teal text-ink"}`}>
        {event.cta}
      </Link>
    </article>
  );
}

function badgeClass(status: EventStatus) {
  if (status === "open" || status === "ready") return "bg-mint text-deep";
  if (status === "invite") return "bg-header text-white";
  return "bg-soft text-muted";
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[][];
}) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} className="rounded-xl border border-line bg-card px-3 py-3 text-ink">
      {options.map(([id, label]) => (
        <option key={id} value={id}>
          {label}
        </option>
      ))}
    </select>
  );
}
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Shell } from "@/components/Shell";
import { useStore } from "@/lib/store";

export default function EventPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { allEvents, user, isRegistered, registerForEvent } = useStore();
  const event = allEvents.find((item) => item.id === id);
  const [agree, setAgree] = useState(false);
  const [news, setNews] = useState(false);
  const [message, setMessage] = useState("");

  if (!event) {
    return (
      <Shell>
        <p>Мероприятие не найдено.</p>
      </Shell>
    );
  }

  const joined = isRegistered(event.id);

  function join() {
    if (!agree) {
      setMessage("Чтобы участвовать, прими правила.");
      return;
    }
    registerForEvent(event!.id);
    setMessage(news ? "Ты записан. Новости останутся в этом браузере." : "Ты записан. Мероприятие появилось в кабинете.");
  }

  return (
    <Shell>
      <p className="text-sm text-muted">
        Мероприятия / {event.topic} / {event.title}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <span className="rounded-full bg-header px-3 py-1 text-xs font-semibold text-white">{event.formatLabel}</span>
        <span className="rounded-full bg-mint px-3 py-1 text-xs font-semibold text-deep">{event.statusLabel}</span>
      </div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.4fr_.8fr]">
        <div>
          <h1 className="text-5xl font-extrabold tracking-tight">{event.title}</h1>
          <p className="mt-3 max-w-2xl text-lg text-muted">{event.blurb}</p>
          <div className="mt-6 h-56 rounded-[28px] bg-cover" />
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Stat value={String(event.questions)} label="вопросов" />
            <Stat value={event.format === "team" ? "3 этапа" : `${event.minutes} мин`} label={event.format === "team" ? "турнир" : "на квиз"} />
            <Stat value={String(event.attempts)} label="попытка" />
          </div>
          <h2 className="mt-8 text-3xl font-extrabold">Готов заглянуть по ту сторону экрана?</h2>
          <p className="mt-3 text-muted">{event.long}</p>
          <p className="mt-3 text-sm text-muted">
            Для {event.audience.toLowerCase()}. Организатор — {event.organizer}.
          </p>
          <div className="mt-6 rounded-[28px] bg-card p-6">
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-2xl font-extrabold">Честная игра, простые правила</h3>
              <span className="rounded-full bg-lime px-3 py-1 text-xs font-bold">До {event.maxPoints.toLocaleString("ru-RU")} баллов</span>
            </div>
            <ul className="mt-4 space-y-3 text-sm">
              <li><b>Один вопрос — один ответ.</b> На каждый вопрос — 30 секунд.</li>
              <li><b>За знания, а не за скорость.</b> Бонус за скорость отключён.</li>
              <li><b>Одна попытка.</b> При равных баллах выше тот, кто ответил быстрее в сумме.</li>
              <li><b>Разбор — после итогов.</b> Правильные ответы откроются после публикации.</li>
            </ul>
          </div>
          <h2 className="mt-8 text-3xl font-extrabold">{event.when} · встречаемся онлайн</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {event.schedule.map((item) => (
              <div key={item.label} className="rounded-2xl border border-line bg-card p-4">
                <div className="text-2xl font-extrabold text-deep">{item.time}</div>
                <div className="mt-1 text-sm text-muted">{item.label}</div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">Время московское (МСК). Ссылка на комнату появится в личном кабинете.</p>
        </div>
        <aside className="rounded-[28px] bg-card p-6">
          <span className="rounded-full bg-mint px-3 py-1 text-xs font-semibold text-deep">Участие бесплатно</span>
          <h2 className="mt-4 text-4xl font-extrabold leading-none">Твоё место в игре</h2>
          <p className="mt-4 text-xl font-bold">{event.when}</p>
          <p className="text-sm text-muted">{event.timeRange}</p>
          {event.registrationUntil && <p className="text-sm text-muted">Регистрация до {event.registrationUntil}</p>}
          {event.status === "done" ? (
            <Link href={`/results/${event.id}`} className="mt-6 block rounded-xl bg-teal py-3 text-center font-bold">
              Смотреть итоги
            </Link>
          ) : !user ? (
            <div className="mt-6 space-y-3">
              <p className="text-sm text-muted">Аккаунт создаётся в отдельном окне регистрации.</p>
              <Link href={`/auth?next=/events/${event.id}`} className="block rounded-xl bg-header py-3 text-center font-bold text-white">
                Создать аккаунт
              </Link>
              <Link href={`/auth?tab=login&next=/events/${event.id}`} className="block rounded-xl border border-line py-3 text-center font-bold">
                Войти
              </Link>
            </div>
          ) : joined ? (
            <div className="mt-6">
              <p className="text-sm text-muted">Ты уже в списке. {user.nickname} увидят в комнате.</p>
              {event.format === "test" ? (
                <Link href={`/test/${event.id}`} className="mt-4 block rounded-xl bg-teal py-3 text-center font-bold">
                  {event.id === "literacy" ? "Продолжить тест" : "Начать тест"}
                </Link>
              ) : event.format === "team" ? (
                <Link href="/cabinet?section=team" className="mt-4 block rounded-xl bg-teal py-3 text-center font-bold">
                  Открыть команду
                </Link>
              ) : (
                <Link href={`/room/${event.id}`} className="mt-4 block rounded-xl bg-teal py-3 text-center font-bold">
                  Войти в комнату →
                </Link>
              )}
            </div>
          ) : (
            <div className="mt-6 space-y-3 text-sm">
              <p>Вход выполнен как {user.name}. Запись сохранится в кабинете.</p>
              <label className="flex gap-2">
                <input type="checkbox" checked={agree} onChange={(item) => setAgree(item.target.checked)} className="accent-teal" />
                Принимаю правила участия. *
              </label>
              <label className="flex gap-2">
                <input type="checkbox" checked={news} onChange={(item) => setNews(item.target.checked)} className="accent-teal" />
                Хочу получать новости. Необязательно.
              </label>
              {message && <p className="font-medium">{message}</p>}
              <button onClick={join} className="w-full rounded-xl bg-teal py-3 font-bold">
                Зарегистрироваться →
              </button>
            </div>
          )}
          {user && joined && message && <p className="mt-3 text-sm">{message}</p>}
        </aside>
      </div>
    </Shell>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-card p-5">
      <div className="text-4xl font-extrabold">{value}</div>
      <div className="text-sm text-muted">{label}</div>
    </div>
  );
}

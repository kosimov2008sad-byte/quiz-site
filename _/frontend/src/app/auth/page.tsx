"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, useTransition } from "react";
import { Shell } from "@/components/Shell";
import { GuestOnly } from "@/components/RequireAuth";
import { useAuth } from "@/lib/auth-context";

export default function AuthPage() {
  return (
    <Suspense fallback={<p className="p-8 text-muted">Загрузка…</p>}>
      <AuthScreen />
    </Suspense>
  );
}

function AuthScreen() {
  const params = useSearchParams();
  const next = params.get("next") || "/cabinet";
  const initialTab = params.get("tab") === "login" ? "login" : "register";
  const [tab, setTab] = useState<"login" | "register">(initialTab);

  return (
    <Shell>
      <GuestOnly next={next}>
      <Link href="/" className="text-sm text-muted">
        ← Вернуться к мероприятиям
      </Link>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="rounded-[28px] bg-deep p-8 text-white md:p-10">
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold tracking-wide">
            ОДИН АККАУНТ — БОЛЬШЕ ВОЗМОЖНОСТЕЙ
          </span>
          <h1 className="mt-8 text-5xl font-extrabold leading-[1.05]">
            Учиться.
            <br />
            Соревноваться.
            <br />
            Расти вместе.
          </h1>
          <p className="mt-6 max-w-sm text-white/80">
            Ваше пространство для новых знаний, сильных команд и честных результатов.
          </p>
          <ul className="mt-8 space-y-5">
            <Benefit title="Все события под рукой" text="Записывайтесь и не пропускайте начало." />
            <Benefit title="Личный прогресс" text="Продолжайте тесты и сохраняйте результаты." />
            <Benefit title="Сильнее в команде" text="Объединяйтесь для инженерных вызовов." />
          </ul>
          <p className="mt-10 text-sm text-white/75">Бесплатно для всех участников. Без подписок и скрытых платежей.</p>
        </aside>
        <section className="rounded-[28px] bg-card p-6 md:p-8">
          <div className="flex gap-2">
            <button onClick={() => setTab("login")} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === "login" ? "bg-header text-white" : "bg-soft"}`}>
              Вход
            </button>
            <button onClick={() => setTab("register")} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === "register" ? "bg-header text-white" : "bg-soft"}`}>
              Регистрация
            </button>
          </div>
          {tab === "register" ? (
            <RegisterForm next={next} onLogin={() => setTab("login")} />
          ) : (
            <LoginForm next={next} />
          )}
        </section>
      </div>
      </GuestOnly>
    </Shell>
  );
}

function RegisterForm({ next, onLogin }: { next: string; onLogin: () => void }) {
  const router = useRouter();
  const { register } = useAuth();
  const [isPending, startTransition] = useTransition();
  
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [rules, setRules] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [news, setNews] = useState(false);
  const [error, setError] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Введите настоящий email.");
    if (name.trim().length < 2) return setError("Укажите имя.");
    if (!/^[A-Za-zА-Яа-я0-9_]{3,20}$/.test(nickname)) return setError("Псевдоним: 3–20 символов.");
    if (password.length < 12 || !/[A-Za-zА-Яа-я]/.test(password) || !/\d/.test(password)) {
      return setError("Пароль — не менее 12 символов, с буквами и цифрами.");
    }
    if (password !== repeat) return setError("Пароли не совпадают.");
    if (!rules || !privacy) return setError("Нужны оба обязательных согласия.");

    startTransition(async () => {
      const message = await register({
        email: email.trim(),
        name: name.trim(),
        nickname: nickname.trim(),
        password,
      });
      if (message) setError(message);
      else router.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/cabinet");
    });
  }

  return (
    <form onSubmit={submit} className="mt-6">
      <h2 className="text-4xl font-extrabold">Создать аккаунт</h2>
      <button type="button" onClick={onLogin} className="mt-2 text-sm text-muted">
        Уже есть аккаунт? Войти по email →
      </button>
      <label className="mt-6 block text-sm font-medium">
        Email *
        <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="alexander@example.ru" className="mt-2 w-full rounded-xl border border-line px-4 py-3 font-normal" />
      </label>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium">
          Имя *
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Александр" className="mt-2 w-full rounded-xl border border-line px-4 py-3 font-normal" />
        </label>
        <label className="text-sm font-medium">
          Псевдоним *
          <input value={nickname} onChange={(event) => setNickname(event.target.value)} placeholder="Алекс_С" className="mt-2 w-full rounded-xl border border-line px-4 py-3 font-normal" />
        </label>
      </div>
      <p className="mt-2 text-xs text-muted">В рейтинге виден только псевдоним, не email и не полное имя.</p>
      <label className="mt-4 block text-sm font-medium">
        Пароль *
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-line px-4 py-3 font-normal" />
      </label>
      <p className="mt-2 text-xs text-muted">Не менее 12 символов: буквы и цифры.</p>
      <label className="mt-4 block text-sm font-medium">
        Повторите пароль *
        <input type="password" value={repeat} onChange={(event) => setRepeat(event.target.value)} className="mt-2 w-full rounded-xl border border-line px-4 py-3 font-normal" />
      </label>
      <div className="mt-5 space-y-3 text-sm">
        <Check checked={rules} onChange={setRules} text="Принимаю пользовательское соглашение и правила сервиса *" />
        <Check checked={privacy} onChange={setPrivacy} text="Даю согласие на обработку персональных данных согласно политике конфиденциальности *" />
        <Check checked={news} onChange={setNews} text="Хочу получать новости и приглашения на мероприятия · необязательно" />
      </div>
      {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}
      <button disabled={isPending} className="mt-5 w-full rounded-xl bg-teal py-3 font-bold disabled:opacity-50">
        {isPending ? "Создание..." : "Создать аккаунт"}
      </button>
    </form>
  );
}

function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const { login } = useAuth();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const message = await login(email, password);
      if (message) setError(message);
      else router.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/cabinet");
    });
  }

  return (
    <form onSubmit={submit} className="mt-6">
      <h2 className="text-4xl font-extrabold">Войти</h2>
      <label className="mt-6 block text-sm font-medium">
        Email *
        <input value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-line px-4 py-3 font-normal" />
      </label>
      <label className="mt-4 block text-sm font-medium">
        Пароль *
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-line px-4 py-3 font-normal" />
      </label>
      {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}
      <button disabled={isPending} className="mt-5 w-full rounded-xl bg-teal py-3 font-bold disabled:opacity-50">
        {isPending ? "Вход..." : "Войти"}
      </button>
    </form>
  );
}

function Benefit({ title, text }: { title: string; text: string }) {
  return (
    <li>
      <div className="font-bold">{title}</div>
      <div className="text-sm text-white/75">{text}</div>
    </li>
  );
}

function Check({ checked, onChange, text }: { checked: boolean; onChange: (value: boolean) => void; text: string }) {
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-1 accent-teal" />
      <span>{text}</span>
    </label>
  );
}
"use client";

import { Suspense, useEffect, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Shell } from "@/components/Shell";
import Link from "next/link";
import { getQuizForPlay, getMe, lookupPin } from "@/lib/api";
import { markPinVerified } from "@/lib/pin-gate";

export default function PinPage() {
  return (
    <Suspense>
      <PinScreen />
    </Suspense>
  );
}

function PinScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const expectedQuizId = searchParams.get("quizId");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [quizTitle, setQuizTitle] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!expectedQuizId) return;
    getQuizForPlay(expectedQuizId).then((data) => {
      if (!("error" in data)) setQuizTitle(data.title);
    });
  }, [expectedQuizId]);

  function formatInput(raw: string) {
    const v = raw.replace(/\D/g, "").slice(0, 6);
    return v.length > 3 ? `${v.slice(0, 3)} ${v.slice(3)}` : v;
  }

  async function goToPlay(quizId: string) {
    markPinVerified(quizId);
    const user = await getMe();
    if (!user) {
      router.push(`/auth?next=/play/${quizId}`);
      return;
    }
    router.push(`/play/${quizId}`);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const clean = pin.replace(/\s/g, "");
    if (clean.length !== 6) {
      setError("PIN должен состоять из 6 цифр.");
      return;
    }

    startTransition(async () => {
      const data = await lookupPin(clean);
      if (!("id" in data)) {
        setError(data.error);
        return;
      }
      if (expectedQuizId && data.id !== expectedQuizId) {
        setError("Этот PIN относится к другому квизу. Введите код от выбранного мероприятия.");
        return;
      }
      await goToPlay(data.id);
    });
  }

  return (
    <Shell>
      <div className="mx-auto mt-8 grid max-w-5xl items-center gap-8 lg:grid-cols-[minmax(0,28rem)_1fr] lg:text-left">
        <div className="text-center lg:text-left">
        <h1 className="text-4xl font-extrabold text-ink">Вход по PIN</h1>
        <p className="mt-2 text-muted">
          {quizTitle
            ? <>Квиз: <strong className="text-ink">{quizTitle}</strong>. Введите 6 цифр от организатора.</>
            : "Шестизначный код от организатора — вход в опубликованный квиз без каталога"}
        </p>

        <form onSubmit={handleSubmit} className="mt-8 rounded-[28px] border border-line bg-card p-8 text-center shadow-sm">
          <p className="text-xs font-bold tracking-wide text-teal">PIN-КОД</p>
          <input
            type="text"
            value={pin}
            onChange={(e) => setPin(formatInput(e.target.value))}
            placeholder="000 000"
            className="mt-4 w-full rounded-2xl bg-soft py-5 text-center font-mono text-4xl font-extrabold tracking-[0.35em] text-ink outline-none ring-teal focus:ring-2"
            autoFocus
          />

          {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={pin.replace(/\s/g, "").length !== 6 || isPending}
            className="mt-6 w-full rounded-xl bg-teal py-4 font-bold text-ink disabled:opacity-50"
          >
            {isPending ? "Проверка…" : "Войти в игру"}
          </button>
        </form>

        <p className="mt-8 text-sm text-muted">
          Нет PIN?{" "}
          <Link href="/" className="font-bold text-teal hover:underline">
            Выбрать квиз на главной
          </Link>
        </p>
        </div>
        <Image
          src="/mascots/laptop.png"
          alt="Маскот VR Concept с ноутбуком и шлемом"
          width={946}
          height={854}
          priority
          className="mx-auto w-full max-w-md"
        />
      </div>
    </Shell>
  );
}
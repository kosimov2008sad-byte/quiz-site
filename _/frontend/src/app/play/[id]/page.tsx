"use client";

import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Shell } from "@/components/Shell";
import {
  getMe,
  getQuizForPlay,
  startAttempt,
  submitAttempt,
  type PlayQuiz,
} from "@/lib/api";
import { isPinVerified } from "@/lib/pin-gate";
import { useXpToast } from "@/components/gamification/XpToast";

const LABELS = ["А", "Б", "В", "Г", "Д", "Е", "Ж", "З"];
const OPTION_STYLES = [
  "hover:border-teal",
  "hover:border-lime",
  "hover:border-deep",
  "hover:border-muted",
];

type AnswerRow = { questionId: string; optionIds: string[] };

export default function PlayQuizPage() {
  const params = useParams();
  const quizId = params.id as string;
  const router = useRouter();
  const searchParams = useSearchParams();
  const authorPreview = searchParams.get("preview") === "author";

  const [quiz, setQuiz] = useState<PlayQuiz | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<AnswerRow[]>([]);
  const [isFinished, setIsFinished] = useState(false);
  const [timer, setTimer] = useState(30);
  const [result, setResult] = useState<{
    score: number;
    correctCount: number;
    totalQuestions: number;
    maxPoints: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const showXp = useXpToast();

  useEffect(() => {
    async function load() {
      const data = await getQuizForPlay(quizId);
      if ("error" in data) {
        setLoadError(data.error);
        return;
      }

      const me = await getMe();
      const isAuthor = Boolean(me?.id && data.authorId && me.id === data.authorId);

      if (
        data.status === "PUBLISHED" &&
        !authorPreview &&
        !isAuthor &&
        !isPinVerified(quizId)
      ) {
        router.replace(`/pin?quizId=${quizId}`);
        return;
      }

      setQuiz(data);
      const start = await startAttempt(quizId);
      if ("error" in start) {
        setLoadError(start.error);
        return;
      }
      setAttemptId(start.attemptId);
    }
    load();
  }, [quizId, authorPreview, router]);

  const currentQ = quiz?.questions[currentIndex];
  const isLive = quiz?.mode === "LIVE";

  useEffect(() => {
    if (!quiz || !currentQ || isFinished || !isLive) return;
    setTimer(currentQ.seconds);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimer((t) => {
        if (t <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [quiz, currentQ?.id, currentIndex, isFinished, isLive]);

  if (loadError) {
    const needsAuth = loadError.includes("авторизован");
    const needsPublish = loadError.includes("опубликован");
    return (
      <Shell>
        <p className="text-red-600">{loadError}</p>
        {needsAuth && (
          <button type="button" className="mt-4 block text-teal" onClick={() => router.push(`/auth?next=/play/${quizId}`)}>
            Войти и попробовать снова
          </button>
        )}
        {needsPublish && (
          <Link href="/author/quizzes" className="mt-4 inline-block text-teal">
            Перейти к квизам и опубликовать →
          </Link>
        )}
      </Shell>
    );
  }

  if (!quiz || !attemptId) return <Shell>Загрузка квиза…</Shell>;
  if (quiz.questions.length === 0) return <Shell>В этом квизе пока нет вопросов.</Shell>;
  if (!currentQ) return null;

  const progress = ((currentIndex + 1) / quiz.questions.length) * 100;

  async function finishQuiz(finalAnswers: AnswerRow[]) {
    setSubmitting(true);
    const res = await submitAttempt(quizId, attemptId!, finalAnswers);
    setSubmitting(false);
    if ("error" in res) {
      alert(res.error);
      return;
    }
    setResult({
      score: res.score,
      correctCount: res.correctCount,
      totalQuestions: res.totalQuestions,
      maxPoints: res.maxPoints,
    });
    if (res.xpGained && res.xpGained > 0) {
      showXp(res.xpGained, res.levelUp ? "Новый уровень!" : "Отличная работа");
    }
    setIsFinished(true);
  }

  function handleAnswer() {
    if (!quiz || !currentQ || !selectedOptionId) return;

    const row: AnswerRow = { questionId: currentQ.id, optionIds: [selectedOptionId] };
    const nextAnswers = [...answers, row];

    if (currentIndex < quiz.questions.length - 1) {
      setAnswers(nextAnswers);
      setCurrentIndex((i) => i + 1);
      setSelectedOptionId(null);
    } else {
      finishQuiz(nextAnswers);
    }
  }

  if (isFinished && result) {
    return (
      <Shell>
        <div className="mx-auto mt-6 max-w-3xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-muted">Итоги квиза</p>
              <h1 className="mt-1 text-4xl font-extrabold tracking-tight">{quiz.title}</h1>
            </div>
            <Image
              src="/mascots/celebrate.png"
              alt="Маскот VR Concept празднует результат"
              width={819}
              height={780}
              priority
              className="h-40 w-auto sm:h-52"
            />
          </div>
          <div className="mt-6 rounded-[28px] border border-line bg-card p-10 text-center">
            <p className="text-muted">Ваш результат</p>
            <MotionScore score={result.score} max={result.maxPoints} />
            <p className="mt-2 text-muted">
              Верно {result.correctCount} из {result.totalQuestions}
            </p>
            <button type="button" onClick={() => router.push("/cabinet")} className="mt-8 rounded-xl bg-teal px-8 py-3 font-bold text-ink">
              Вернуться в кабинет
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell mode="play" playTitle={quiz.title}>
      <div className="mx-auto max-w-3xl py-4">
        <div className="mb-4 h-2 overflow-hidden rounded-full bg-soft">
          <div className="h-full rounded-full bg-teal transition-all" style={{ width: `${progress}%` }} />
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <span className="rounded-full bg-card px-4 py-2 text-sm font-bold shadow-sm">
            {quiz.mode === "LIVE" ? "Живой квиз" : "Самостоятельный тест"}
          </span>
          <span className="rounded-full bg-card px-4 py-2 text-sm font-bold shadow-sm">
            {currentIndex + 1} / {quiz.questions.length}
          </span>
          {isLive && (
            <span className={`rounded-full px-4 py-2 text-sm font-bold ${timer <= 5 ? "bg-lime text-ink" : "bg-header text-white"}`}>
              {timer} сек
            </span>
          )}
        </div>

        <MotionCard>
          <p className="text-sm text-muted">
            <strong className="text-ink">{currentQ.points}</strong> баллов
          </p>
          <h2 className="mt-4 text-3xl font-extrabold leading-tight">
            {currentQ.title?.trim() || currentQ.prompt?.trim() || "Вопрос"}
          </h2>

          <div className="mt-8 space-y-3">
            {currentQ.options.map((opt, index) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedOptionId(opt.id)}
                className={`flex w-full items-center gap-4 rounded-2xl border-2 bg-card p-4 text-left transition ${
                  selectedOptionId === opt.id ? "border-teal bg-mint" : `border-line ${OPTION_STYLES[index % OPTION_STYLES.length]}`
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-soft text-lg font-extrabold">
                  {LABELS[index] ?? index + 1}
                </span>
                <span className="text-lg font-semibold">{opt.text}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleAnswer}
            disabled={!selectedOptionId || submitting}
            className="mt-8 w-full rounded-xl bg-header py-4 font-bold text-white disabled:opacity-50"
          >
            {submitting ? "Сохранение…" : currentIndex < quiz.questions.length - 1 ? "Ответить →" : "Завершить квиз"}
          </button>
        </MotionCard>
      </div>
    </Shell>
  );
}

function MotionScore({ score, max }: { score: number; max: number }) {
  return (
    <p className="mt-6 text-6xl font-black text-teal">
      {score} <span className="text-3xl text-muted">/ {max}</span>
    </p>
  );
}

function MotionCard({ children }: { children: React.ReactNode }) {
  return <div className="rounded-[28px] border border-line bg-card p-8 shadow-sm">{children}</div>;
}
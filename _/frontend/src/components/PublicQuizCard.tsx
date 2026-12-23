import Link from "next/link";
import type { PublicQuiz } from "@/lib/api";

const COVER_CLASS = ["bg-teal/25", "bg-lime/35", "bg-cover"] as const;

export function PublicQuizCard({ quiz, index = 0 }: { quiz: PublicQuiz; index?: number }) {
  const formatLabel = quiz.mode === "LIVE" ? "Живой квиз" : "Самостоятельный тест";
  const year = new Date(quiz.updatedAt).getFullYear();
  const questions = quiz._count?.questions ?? 0;
  const authorName = quiz.author?.nickname ?? quiz.author?.name ?? "Автор";

  return (
    <article className="flex flex-col rounded-[28px] border border-line bg-card p-4 text-ink">
      <div className={`h-36 rounded-2xl ${COVER_CLASS[index % COVER_CLASS.length]}`} />
      <div className="mt-4 flex items-center justify-between text-sm text-muted">
        <span>{formatLabel}</span>
        <span>{year}</span>
      </div>
      <h3 className="mt-2 text-2xl font-extrabold leading-tight">{quiz.title}</h3>
      <p className="mt-3 text-sm font-semibold">
        {quiz.mode === "LIVE" ? "Быстрое прохождение · PIN" : "В своём темпе"}
      </p>
      <p className="text-sm text-muted">
        {questions} {questions === 1 ? "вопрос" : questions < 5 ? "вопроса" : "вопросов"} · Индивидуально
      </p>
      <p className="text-sm text-muted">Участникам и студентам</p>
      <p className="mt-2 text-sm text-muted">Организатор: {authorName}</p>
      <span className="mt-3 w-fit rounded-full bg-mint px-3 py-1 text-xs font-semibold text-deep">
        Можно начать
      </span>
      <Link href={`/pin?quizId=${quiz.id}`} className="mt-4 block rounded-xl bg-teal py-3 text-center font-bold text-ink">
        Ввести PIN
      </Link>
    </article>
  );
}
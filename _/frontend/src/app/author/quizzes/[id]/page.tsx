"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Shell } from "@/components/Shell";
import { PinCodeCard } from "@/components/PinCodeCard";
import {
  addQuestion,
  deleteQuestion,
  getQuizForAuthor,
  publishQuiz,
  updateQuestion,
  updateQuiz,
  type QuizMode,
} from "@/lib/api";

const LABELS = ["А", "Б", "В", "Г", "Д", "Е", "Ж", "З"];

type EditorOption = { key: string; text: string; isCorrect: boolean };
type EditorQuestion = {
  title: string;
  type: string;
  seconds: number;
  points: number;
  options: EditorOption[];
};

type AuthorOption = { id: string; text: string; isCorrect: boolean; order: number };
type SavedQuestion = {
  id: string;
  title: string;
  points: number;
  order: number;
  type: string;
  seconds: number;
  options: AuthorOption[];
};

function questionToEditor(q: SavedQuestion): EditorQuestion {
  const opts =
    q.options.length > 0
      ? q.options.map((o, i) => ({
          key: LABELS[i] ?? String(i + 1),
          text: o.text,
          isCorrect: o.isCorrect,
        }))
      : newQuestion().options;
  return {
    title: q.title,
    type: q.type,
    seconds: q.seconds || 30,
    points: q.points,
    options: opts,
  };
}

function newQuestion(): EditorQuestion {
  return {
    title: "",
    type: "single",
    seconds: 30,
    points: 100,
    options: LABELS.slice(0, 4).map((key, i) => ({
      key,
      text: "",
      isCorrect: i === 0,
    })),
  };
}

export default function QuizEditorPage() {
  const params = useParams();
  const quizId = params.id as string;

  const [quizTitle, setQuizTitle] = useState("");
  const [quizDescription, setQuizDescription] = useState("");
  const [quizStatus, setQuizStatus] = useState("DRAFT");
  const [quizMode, setQuizMode] = useState<QuizMode>("LIVE");
  const [maxAttempts, setMaxAttempts] = useState(1);
  const [pin, setPin] = useState<string | null>(null);
  const [questionsLocked, setQuestionsLocked] = useState(false);
  const [savedQuestions, setSavedQuestions] = useState<SavedQuestion[]>([]);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [question, setQuestion] = useState<EditorQuestion>(newQuestion);

  const reload = useCallback(async () => {
    const data = await getQuizForAuthor(quizId);
    if (data.error) {
      setMessage(data.error);
      return;
    }
    setQuizTitle(data.title);
    setQuizDescription(data.description ?? "");
    setQuizStatus(data.status);
    setQuizMode(data.mode);
    setMaxAttempts(data.maxAttempts ?? 1);
    setPin(data.pin);
    setQuestionsLocked(Boolean(data.questionsLocked));
    setSavedQuestions(
      (data.questions ?? []).map((q: SavedQuestion) => ({
        id: q.id,
        title: q.title,
        points: q.points,
        order: q.order,
        type: q.type,
        seconds: q.seconds,
        options: q.options ?? [],
      }))
    );
  }, [quizId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const payloadFromEditor = () => ({
    title: question.title.trim(),
    type: question.type,
    seconds: quizMode === "LIVE" ? question.seconds : 0,
    points: question.points,
    options: question.options.map((o) => ({
      text: o.text.trim() || `Вариант ${o.key}`,
      isCorrect: o.isCorrect,
    })),
  });

  async function handleSaveSettings() {
    if (quizTitle.trim().length < 3) {
      setMessage("Название — минимум 3 символа");
      return;
    }
    setIsSavingSettings(true);
    setMessage("Сохранение настроек…");
    const result = await updateQuiz(quizId, {
      title: quizTitle.trim(),
      description: quizDescription.trim(),
      ...(quizStatus === "DRAFT" ? { mode: quizMode } : {}),
      maxAttempts,
    });
    if ("success" in result) {
      setMessage("Настройки квиза сохранены");
      await reload();
    } else {
      setMessage(`Ошибка: ${result.error}`);
    }
    setIsSavingSettings(false);
  }

  function startNewQuestion() {
    setEditingQuestionId(null);
    setQuestion(newQuestion());
    setMessage("");
  }

  function startEditQuestion(q: SavedQuestion) {
    if (questionsLocked) {
      setMessage(
        "Вопросы заблокированы: есть завершённые прохождения. Создайте новый квиз для другой версии."
      );
      return;
    }
    setEditingQuestionId(q.id);
    setQuestion(questionToEditor(q));
    setMessage("");
  }

  async function handleSave() {
    if (questionsLocked && editingQuestionId) {
      setMessage("Нельзя менять вопросы после завершённых прохождений.");
      return;
    }
    if (!question.title.trim()) {
      setMessage("Введите текст вопроса");
      return;
    }
    setIsSaving(true);
    setMessage("Сохранение…");
  const body = payloadFromEditor();
    const result = editingQuestionId
      ? await updateQuestion(quizId, editingQuestionId, body)
      : await addQuestion(quizId, body);
    if ("success" in result) {
      setMessage(editingQuestionId ? "Вопрос обновлён" : "Вопрос добавлен");
      startNewQuestion();
      await reload();
    } else {
      setMessage(`Ошибка: ${result.error}`);
    }
    setIsSaving(false);
  }

  async function handleDeleteQuestion(questionId: string, title: string) {
    if (questionsLocked) {
      alert("Нельзя удалять вопросы: есть завершённые прохождения. Создайте новый квиз.");
      return;
    }
    if (!confirm(`Удалить «${title}»?`)) return;
    const r = await deleteQuestion(quizId, questionId);
    if ("success" in r) {
      if (editingQuestionId === questionId) startNewQuestion();
      await reload();
    } else alert(r.error);
  }

  async function handlePublish() {
    const r = await publishQuiz(quizId);
    if ("success" in r) {
      setQuizStatus("PUBLISHED");
      setMessage("Квиз опубликован — появится на главной и по PIN");
      await reload();
    } else alert(r.error);
  }

  return (
    <Shell mode="author">
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
        <Link href="/author/quizzes" className="hover:text-teal">
          Мои квизы
        </Link>
        <span>/</span>
        <span className="text-ink">Редактор</span>
      </div>

      <div className="mt-4 grid gap-8 lg:grid-cols-[340px_1fr]">
        <aside className="space-y-4 lg:sticky lg:top-8 lg:self-start">
          <div className="rounded-[28px] border border-line bg-card p-6">
            <p className="text-xs font-bold tracking-wide text-teal">НАСТРОЙКИ КВИЗА</p>
            <label className="mt-4 block text-sm font-semibold">
              Название
              <input
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                className="mt-2 w-full rounded-xl border border-line bg-soft px-3 py-2 font-bold outline-none focus:border-teal"
              />
            </label>
            <label className="mt-3 block text-sm font-semibold">
              Описание
              <textarea
                value={quizDescription}
                onChange={(e) => setQuizDescription(e.target.value)}
                rows={3}
                className="mt-2 w-full rounded-xl border border-line bg-soft px-3 py-2 text-sm outline-none focus:border-teal"
              />
            </label>
            {quizStatus === "DRAFT" ? (
              <label className="mt-3 block text-sm font-semibold">
                Формат
                <select
                  value={quizMode}
                  onChange={(e) => setQuizMode(e.target.value as QuizMode)}
                  className="mt-2 w-full rounded-xl border border-line bg-soft px-3 py-2"
                >
                  <option value="LIVE">Быстрый квиз</option>
                  <option value="SELF_PACED">Самостоятельный</option>
                </select>
              </label>
            ) : (
              <p className="mt-3 text-sm text-muted">
                {quizMode === "LIVE" ? "Быстрый квиз" : "Самостоятельный"} · опубликован
              </p>
            )}
            <label className="mt-3 block text-sm font-semibold">
              Лимит попыток
              <input
                type="number"
                min={1}
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(Math.max(1, Number(e.target.value) || 1))}
                className="mt-2 w-full rounded-xl border border-line bg-soft px-3 py-2"
              />
            </label>
            <button
              type="button"
              disabled={isSavingSettings}
              onClick={handleSaveSettings}
              className="mt-4 w-full rounded-xl border border-line py-2 text-sm font-bold hover:bg-soft disabled:opacity-50"
            >
              {isSavingSettings ? "Сохранение…" : "Сохранить настройки"}
            </button>
            <p className="mt-3 text-xs text-muted">Вопросов: {savedQuestions.length}</p>
          </div>

          {pin && <PinCodeCard pin={pin} title="Дайте этот код участникам" />}

          {questionsLocked && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              Вопросы зафиксированы: участники уже завершили прохождения. Редактирование и удаление отключены,
              чтобы сохранить баллы и ответы.
            </div>
          )}

          <StepsBar status={quizStatus} count={savedQuestions.length} />

          {quizStatus === "DRAFT" ? (
            <button
              type="button"
              disabled={savedQuestions.length === 0}
              onClick={handlePublish}
              className="w-full rounded-xl bg-header py-3 font-bold text-white disabled:opacity-50"
            >
              Опубликовать квиз
            </button>
          ) : (
            <div className="rounded-2xl bg-mint px-4 py-3 text-center text-sm font-semibold text-deep">
              Квиз на главной странице
            </div>
          )}

          <Link
            href={`/play/${quizId}?preview=author`}
            className="block w-full rounded-xl border border-line py-3 text-center font-bold hover:bg-soft"
          >
            Тестовый проход
          </Link>

          {savedQuestions.length > 0 && (
            <div className="rounded-[28px] border border-line bg-card p-4">
              <h2 className="mb-3 text-sm font-bold text-muted">Список вопросов</h2>
              <ul className="max-h-48 space-y-2 overflow-auto text-sm">
                {savedQuestions.map((q, i) => (
                  <li
                    key={q.id}
                    className={`flex items-start justify-between gap-2 rounded-xl px-3 py-2 ${
                      editingQuestionId === q.id ? "bg-mint ring-1 ring-teal" : "bg-soft"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => startEditQuestion(q)}
                      disabled={questionsLocked}
                      className="line-clamp-2 text-left text-sm font-medium hover:text-teal disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {i + 1}. {q.title}{" "}
                      <span className="text-muted">({q.points} б.)</span>
                    </button>
                    {!questionsLocked ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(q.id, q.title)}
                        className="shrink-0 text-xs font-bold text-red-600"
                        aria-label="Удалить вопрос"
                      >
                        ×
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>

        <section className="rounded-[28px] bg-card p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-wide text-teal">
                {editingQuestionId ? "РЕДАКТИРОВАНИЕ" : "НОВЫЙ ВОПРОС"}
              </p>
              <h2 className="mt-2 text-2xl font-extrabold">
                {editingQuestionId ? "Изменить вопрос" : "Конструктор вопроса"}
              </h2>
            </div>
            {editingQuestionId ? (
              <button
                type="button"
                onClick={startNewQuestion}
                className="rounded-xl border border-line px-4 py-2 text-sm font-bold hover:bg-soft"
              >
                + Новый вопрос
              </button>
            ) : null}
          </div>

          {message && (
            <div className="mt-4 rounded-xl bg-mint px-4 py-3 text-sm font-semibold text-deep">{message}</div>
          )}

          <label className="mt-6 block text-sm font-semibold text-ink">
            Текст вопроса *
            <textarea
              value={question.title}
              onChange={(e) => setQuestion({ ...question, title: e.target.value })}
              placeholder="Что такое VR?"
              className="mt-2 min-h-[100px] w-full rounded-2xl border border-line bg-soft px-4 py-4 text-xl font-bold outline-none focus:border-teal"
            />
          </label>

          <div className={`mt-6 grid gap-4 ${quizMode === "LIVE" ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
            <Field label="Баллы" type="number" min={1} value={question.points} onChange={(v) => setQuestion({ ...question, points: v })} />
            {quizMode === "LIVE" && (
              <Field
                label="Секунд на ответ"
                type="number"
                min={5}
                value={question.seconds}
                onChange={(v) => setQuestion({ ...question, seconds: v })}
              />
            )}
            <label className="block text-sm font-semibold">
              Тип
              <select
                value={question.type}
                onChange={(e) => setQuestion({ ...question, type: e.target.value })}
                className="mt-2 w-full rounded-xl border border-line px-4 py-3"
              >
                <option value="single">Один ответ</option>
                <option value="multiple">Несколько</option>
                <option value="text">Текст</option>
              </select>
            </label>
          </div>

          <p className="mt-8 text-sm font-semibold text-ink">Варианты (нажмите, чтобы отметить верный)</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {question.options.map((opt) => (
              <div
                key={opt.key}
                role="button"
                tabIndex={0}
                onClick={() =>
                  setQuestion({
                    ...question,
                    options: question.options.map((o) => ({ ...o, isCorrect: o.key === opt.key })),
                  })
                }
                className={`flex items-center gap-3 rounded-2xl border-2 p-4 transition ${
                  opt.isCorrect ? "border-teal bg-mint" : "border-line bg-soft"
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card text-lg font-extrabold">
                  {opt.key}
                </span>
                <input
                  value={opt.text}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    setQuestion({
                      ...question,
                      options: question.options.map((o) => (o.key === opt.key ? { ...o, text: e.target.value } : o)),
                    })
                  }
                  placeholder={`Ответ ${opt.key}`}
                  className="w-full bg-transparent font-semibold outline-none"
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || (questionsLocked && Boolean(editingQuestionId))}
            className="mt-8 w-full rounded-xl bg-teal py-4 text-lg font-bold text-ink disabled:opacity-50"
          >
            {isSaving
              ? "Сохранение…"
              : editingQuestionId
                ? questionsLocked
                  ? "Изменения недоступны"
                  : "Сохранить изменения"
                : "Добавить вопрос в квиз"}
          </button>
        </section>
      </div>
    </Shell>
  );
}

function Field({
  label,
  value,
  onChange,
  min,
  type,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  type: string;
}) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <input
        type={type}
        min={min}
        value={value}
        onChange={(e) => onChange(Math.max(min, Number(e.target.value) || min))}
        className="mt-2 w-full rounded-xl border border-line px-4 py-3 font-normal"
      />
    </label>
  );
}

function StepsBar({ status, count }: { status: string; count: number }) {
  return (
    <div className="rounded-[28px] border border-line bg-card p-4 text-sm">
      <div className={`flex justify-between ${status === "PUBLISHED" ? "text-teal" : "text-muted"}`}>
        <span>✓ Настройки</span>
        <span className={count > 0 ? "text-teal font-semibold" : ""}>→ Вопросы</span>
        <span className={status === "PUBLISHED" ? "text-teal font-semibold" : ""}>→ Публикация</span>
      </div>
    </div>
  );
}
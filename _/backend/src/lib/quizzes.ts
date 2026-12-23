import type { Request, Response } from "express";
import { AttemptStatus, QuizMode } from "@prisma/client";
import { prisma } from "./prisma.js";
import { getSessionFromRequest } from "./auth.js";
import { awardXp } from "./gamification.js";

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function parseMode(value: unknown): QuizMode {
  if (value === "SELF_PACED" || value === "self" || value === "test") {
    return QuizMode.SELF_PACED;
  }
  return QuizMode.LIVE;
}

/** Скрывает isCorrect для режима прохождения */
function toPlayQuiz(quiz: {
  id: string;
  title: string;
  description: string | null;
  status: string;
  mode: QuizMode;
  pin: string | null;
  authorId: string;
  deadlineAt: Date | null;
  maxAttempts: number;
  createdAt: Date;
  updatedAt: Date;
  questions: {
    id: string;
    title: string;
    prompt: string;
    type: string;
    seconds: number;
    points: number;
    order: number;
    options: { id: string; text: string; order: number; isCorrect: boolean }[];
  }[];
}) {
  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description,
    status: quiz.status,
    mode: quiz.mode,
    authorId: quiz.authorId,
    deadlineAt: quiz.deadlineAt,
    maxAttempts: quiz.maxAttempts,
    createdAt: quiz.createdAt,
    updatedAt: quiz.updatedAt,
    questions: quiz.questions.map((q) => ({
      id: q.id,
      title: q.title,
      prompt: q.prompt,
      type: q.type,
      seconds: q.seconds,
      points: q.points,
      order: q.order,
      options: q.options.map((o) => ({
        id: o.id,
        text: o.text,
        order: o.order,
      })),
    })),
  };
}

export async function listQuizzesHandler(req: Request, res: Response) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return res.status(401).json({ error: "Вы не авторизованы." });
    }

    const authorId = req.query.authorId;
    if (!authorId || typeof authorId !== "string") {
      return res.status(400).json({ error: "Укажите authorId." });
    }

    if (authorId !== session.userId) {
      return res.status(403).json({ error: "Нет доступа к квизам другого автора." });
    }

    const quizzes = await prisma.quiz.findMany({
      where: { authorId },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { questions: true, attempts: true } },
      },
    });

    return res.json(quizzes);
  } catch (error) {
    console.error("Ошибка в API /api/quizzes:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
}

/** Публичный каталог для главной (задача 7 фронта) */
export async function listPublicQuizzesHandler(req: Request, res: Response) {
  try {
    const modeParam = req.query.mode;
    const where: { status: string; mode?: QuizMode } = { status: "PUBLISHED" };
    if (modeParam === "LIVE" || modeParam === "SELF_PACED") {
      where.mode = modeParam;
    }

    const quizzes = await prisma.quiz.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        mode: true,
        status: true,
        deadlineAt: true,
        maxAttempts: true,
        createdAt: true,
        updatedAt: true,
        author: { select: { id: true, name: true, nickname: true } },
        _count: { select: { questions: true } },
      },
    });

    return res.json(quizzes);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
}

export async function getQuizHandler(req: Request, res: Response) {
  try {
    const id = firstParam(req.params.id);
    const view = req.query.view === "author" ? "author" : "play";

    const quiz = await prisma.quiz.findUnique({
      where: { id },
      include: {
        questions: {
          orderBy: { order: "asc" },
          include: {
            options: { orderBy: { order: "asc" } },
          },
        },
      },
    });

    if (!quiz) return res.status(404).json({ error: "Квиз не найден" });

    if (view === "author") {
      const session = await getSessionFromRequest(req);
      if (!session || session.userId !== quiz.authorId) {
        return res.status(403).json({ error: "Нет доступа к редактору квиза." });
      }
      const finishedAttemptsCount = await countFinishedAttempts(quiz.id);
      return res.json({
        ...quiz,
        finishedAttemptsCount,
        questionsLocked: finishedAttemptsCount > 0,
      });
    }

    // Участник: только опубликованные (или автор может предпросматривать черновик)
    const session = await getSessionFromRequest(req);
    const isAuthor = session?.userId === quiz.authorId;
    if (quiz.status !== "PUBLISHED" && !isAuthor) {
      return res.status(403).json({ error: "Квиз ещё не опубликован." });
    }

    return res.json(toPlayQuiz(quiz));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
}

export async function pinLookupHandler(req: Request, res: Response) {
  try {
    const pin = req.query.pin;
    if (!pin || typeof pin !== "string") {
      return res.status(400).json({ error: "Введите PIN" });
    }

    const quiz = await prisma.quiz.findUnique({
      where: { pin },
      select: {
        id: true,
        title: true,
        mode: true,
        status: true,
        pin: true,
        deadlineAt: true,
        maxAttempts: true,
        _count: { select: { questions: true } },
      },
    });

    if (!quiz) {
      return res.status(404).json({ error: "Квиз с таким PIN не найден. Проверьте цифры или создайте квиз заново." });
    }

    if (quiz.status !== "PUBLISHED") {
      return res.status(404).json({
        error: "Квиз с таким PIN не найден. Проверьте цифры или обратитесь к организатору.",
      });
    }

    return res.json(quiz);
  } catch (error) {
    console.error("Ошибка при поиске по PIN:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
}

export async function createQuizHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  try {
    const dbUser = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!dbUser || (dbUser.role !== "AUTHOR" && dbUser.role !== "ADMIN")) {
      return res
        .status(403)
        .json({ error: "У вас нет прав на создание квиза (нужна роль AUTHOR)." });
    }

    const body = req.body as {
      title?: string;
      description?: string;
      mode?: string;
      deadlineAt?: string | null;
      maxAttempts?: number;
    };

    if (!body.title || body.title.trim().length < 3) {
      return res
        .status(400)
        .json({ error: "Название квиза должно быть не менее 3 символов." });
    }

    const mode = parseMode(body.mode);
    const maxAttempts =
      typeof body.maxAttempts === "number" && body.maxAttempts > 0
        ? Math.floor(body.maxAttempts)
        : 1;

    let deadlineAt: Date | null = null;
    if (body.deadlineAt) {
      deadlineAt = new Date(body.deadlineAt);
      if (Number.isNaN(deadlineAt.getTime())) {
        return res.status(400).json({ error: "Некорректный deadlineAt." });
      }
    }

    const generatedPin = Math.floor(100000 + Math.random() * 900000).toString();

    const quiz = await prisma.quiz.create({
      data: {
        title: body.title.trim(),
        description: (body.description ?? "").trim(),
        authorId: dbUser.id,
        status: "DRAFT",
        mode,
        pin: generatedPin,
        deadlineAt,
        maxAttempts,
      },
    });

    return res.json({
      success: true,
      quizId: quiz.id,
      pin: generatedPin,
      mode: quiz.mode,
      status: quiz.status,
    });
  } catch (error) {
    console.error("Ошибка при создании квиза:", error);
    return res
      .status(500)
      .json({ error: "Не удалось создать квиз. Проверьте подключение к БД." });
  }
}

/** Публикация квиза — после этого виден на главной и по PIN */
export async function publishQuizHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  const quizId = firstParam(req.params.id);

  try {
    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: { _count: { select: { questions: true } } },
    });

    if (!quiz || quiz.authorId !== session.userId) {
      return res.status(404).json({ error: "Квиз не найден или нет доступа." });
    }

    if (quiz._count.questions < 1) {
      return res
        .status(400)
        .json({ error: "Добавьте хотя бы один вопрос перед публикацией." });
    }

    const updated = await prisma.quiz.update({
      where: { id: quizId },
      data: { status: "PUBLISHED" },
      select: {
        id: true,
        title: true,
        status: true,
        mode: true,
        pin: true,
      },
    });

    await awardXp(session.userId, {
      kind: "quiz_publish",
      amount: 30,
      dedupeKey: `publish:${quizId}`,
    });

    return res.json({ success: true, quiz: updated });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Не удалось опубликовать квиз." });
  }
}

type QuestionBody = {
  title: string;
  type: string;
  seconds: number;
  points: number;
  options: { text: string; isCorrect: boolean }[];
};

function validateQuestionBody(data: QuestionBody, mode: QuizMode): string | null {
  if (!data.title?.trim()) return "Введите текст вопроса";
  if (!Array.isArray(data.options) || data.options.length < 2) {
    return "Добавьте минимум два варианта ответа.";
  }
  const options = data.options.map((o) => ({
    text: (o.text ?? "").trim() || "Вариант",
    isCorrect: Boolean(o.isCorrect),
  }));
  if (data.type === "text") return null;
  const correctCount = options.filter((o) => o.isCorrect).length;
  if (data.type === "single" && correctCount !== 1) {
    return "Для типа «один ответ» отметьте ровно один верный вариант.";
  }
  if (data.type === "multiple" && correctCount < 1) {
    return "Отметьте хотя бы один верный вариант.";
  }
  if (mode !== QuizMode.SELF_PACED && (!data.seconds || data.seconds < 5)) {
    return "Укажите не менее 5 секунд на ответ.";
  }
  return null;
}

async function assertQuizOwner(quizId: string, userId: string) {
  const quiz = await prisma.quiz.findUnique({ where: { id: quizId } });
  if (!quiz || quiz.authorId !== userId) return null;
  return quiz;
}

async function countFinishedAttempts(quizId: string) {
  return prisma.quizAttempt.count({
    where: { quizId, status: AttemptStatus.FINISHED },
  });
}

const QUESTIONS_LOCKED_MESSAGE =
  "Нельзя менять или удалять вопросы: у квиза есть завершённые прохождения. Создайте новый квиз для другой версии.";

async function assertQuestionsMutable(quizId: string) {
  const finished = await countFinishedAttempts(quizId);
  return finished === 0 ? null : QUESTIONS_LOCKED_MESSAGE;
}

export async function updateQuizHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  const dbUser = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!dbUser || (dbUser.role !== "AUTHOR" && dbUser.role !== "ADMIN")) {
    return res.status(403).json({ error: "Нет прав на редактирование." });
  }

  const quizId = firstParam(req.params.id);
  const body = req.body as {
    title?: string;
    description?: string;
    mode?: string;
    deadlineAt?: string | null;
    maxAttempts?: number;
  };

  try {
    const quiz = await assertQuizOwner(quizId, session.userId);
    if (!quiz) return res.status(404).json({ error: "Квиз не найден или нет доступа." });

    const data: {
      title?: string;
      description?: string;
      mode?: QuizMode;
      deadlineAt?: Date | null;
      maxAttempts?: number;
    } = {};

    if (body.title !== undefined) {
      const title = body.title.trim();
      if (title.length < 3) {
        return res.status(400).json({ error: "Название квиза должно быть не менее 3 символов." });
      }
      data.title = title;
    }

    if (body.description !== undefined) {
      data.description = body.description.trim();
    }

    if (body.mode !== undefined) {
      if (quiz.status === "PUBLISHED") {
        return res
          .status(400)
          .json({ error: "Режим нельзя менять у опубликованного квиза. Создайте новый квиз." });
      }
      data.mode = parseMode(body.mode);
    }

    if (body.maxAttempts !== undefined) {
      const n = Number(body.maxAttempts);
      if (!Number.isFinite(n) || n < 1) {
        return res.status(400).json({ error: "maxAttempts должен быть ≥ 1." });
      }
      data.maxAttempts = Math.floor(n);
    }

    if (body.deadlineAt !== undefined) {
      if (body.deadlineAt === null || body.deadlineAt === "") {
        data.deadlineAt = null;
      } else {
        const deadlineAt = new Date(body.deadlineAt);
        if (Number.isNaN(deadlineAt.getTime())) {
          return res.status(400).json({ error: "Некорректный deadlineAt." });
        }
        data.deadlineAt = deadlineAt;
      }
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: "Нет полей для обновления." });
    }

    const updated = await prisma.quiz.update({
      where: { id: quizId },
      data,
    });

    return res.json({ success: true, quiz: updated });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Не удалось обновить квиз." });
  }
}

export async function updateQuestionHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  const dbUser = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!dbUser || (dbUser.role !== "AUTHOR" && dbUser.role !== "ADMIN")) {
    return res.status(403).json({ error: "Нет прав на редактирование." });
  }

  const quizId = firstParam(req.params.id);
  const questionId = firstParam(req.params.questionId);
  const questionData = req.body as QuestionBody;

  try {
    const quiz = await assertQuizOwner(quizId, session.userId);
    if (!quiz) return res.status(404).json({ error: "Квиз не найден или нет доступа." });

    const existing = await prisma.question.findUnique({ where: { id: questionId } });
    if (!existing || existing.quizId !== quizId) {
      return res.status(404).json({ error: "Вопрос не найден." });
    }

    const mutableError = await assertQuestionsMutable(quizId);
    if (mutableError) return res.status(409).json({ error: mutableError });

    const validationError = validateQuestionBody(questionData, quiz.mode);
    if (validationError) return res.status(400).json({ error: validationError });

    const questionSeconds =
      quiz.mode === QuizMode.SELF_PACED ? 0 : Math.max(5, Number(questionData.seconds) || 30);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.option.deleteMany({ where: { questionId } });
      return tx.question.update({
        where: { id: questionId },
        data: {
          title: questionData.title.trim(),
          prompt: questionData.title.trim(),
          type: questionData.type,
          seconds: questionSeconds,
          points: Math.max(1, Number(questionData.points) || 100),
          options: {
            create: questionData.options.map((opt, index) => ({
              text: opt.text.trim() || `Вариант ${index + 1}`,
              isCorrect: opt.isCorrect,
              order: index + 1,
            })),
          },
        },
        include: { options: { orderBy: { order: "asc" } } },
      });
    });

    return res.json({ success: true, question: updated });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Не удалось обновить вопрос." });
  }
}

export async function deleteQuizHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  const quizId = firstParam(req.params.id);

  try {
    const quiz = await prisma.quiz.findUnique({ where: { id: quizId } });
    if (!quiz || quiz.authorId !== session.userId) {
      return res.status(404).json({ error: "Квиз не найден или нет доступа." });
    }

    await prisma.quiz.delete({ where: { id: quizId } });
    return res.json({ success: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Не удалось удалить квиз." });
  }
}

export async function deleteQuestionHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  const quizId = firstParam(req.params.id);
  const questionId = firstParam(req.params.questionId);

  try {
    const quiz = await prisma.quiz.findUnique({ where: { id: quizId } });
    if (!quiz || quiz.authorId !== session.userId) {
      return res.status(404).json({ error: "Квиз не найден или нет доступа." });
    }

    const question = await prisma.question.findUnique({ where: { id: questionId } });
    if (!question || question.quizId !== quizId) {
      return res.status(404).json({ error: "Вопрос не найден." });
    }

    const mutableError = await assertQuestionsMutable(quizId);
    if (mutableError) return res.status(409).json({ error: mutableError });

    await prisma.question.delete({ where: { id: questionId } });
    return res.json({ success: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Не удалось удалить вопрос." });
  }
}

export async function addQuestionHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  const dbUser = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!dbUser || (dbUser.role !== "AUTHOR" && dbUser.role !== "ADMIN")) {
    return res.status(403).json({ error: "Нет прав на редактирование." });
  }

  const quizId = firstParam(req.params.id);
  const questionData = req.body as QuestionBody;

  try {
    const quiz = await prisma.quiz.findUnique({ where: { id: quizId } });
    if (!quiz || quiz.authorId !== session.userId) {
      return res
        .status(404)
        .json({ error: "Квиз не найден или у вас нет к нему доступа." });
    }

    const validationError = validateQuestionBody(questionData, quiz.mode);
    if (validationError) return res.status(400).json({ error: validationError });

    const questionCount = await prisma.question.count({ where: { quizId } });

    const questionSeconds =
      quiz.mode === QuizMode.SELF_PACED ? 0 : Math.max(5, Number(questionData.seconds) || 30);

    const newQuestion = await prisma.question.create({
      data: {
        quizId,
        title: questionData.title,
        prompt: questionData.title,
        type: questionData.type,
        seconds: questionSeconds,
        points: questionData.points,
        order: questionCount + 1,
        options: {
          create: questionData.options.map((opt, index) => ({
            text: opt.text,
            isCorrect: opt.isCorrect,
            order: index + 1,
          })),
        },
      },
    });

    return res.json({ success: true, questionId: newQuestion.id });
  } catch (error) {
    console.error("Ошибка при сохранении вопроса:", error);
    return res.status(500).json({ error: "Не удалось сохранить вопрос в базу." });
  }
}
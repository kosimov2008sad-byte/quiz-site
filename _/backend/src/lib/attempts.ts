import type { Request, Response } from "express";
import { AttemptStatus } from "@prisma/client";
import { prisma } from "./prisma.js";
import { getSessionFromRequest } from "./auth.js";
import { awardQuizFinish } from "./gamification.js";

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

type SubmitAnswer = {
  questionId: string;
  optionIds?: string[];
  textAnswer?: string;
};

function sameSet(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((id) => setB.has(id));
}

export async function startAttemptHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  const quizId = firstParam(req.params.id);

  try {
    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: { _count: { select: { questions: true } } },
    });

    if (!quiz) return res.status(404).json({ error: "Квиз не найден" });
    const isAuthor = quiz.authorId === session.userId;
    if (quiz.status !== "PUBLISHED" && !isAuthor) {
      return res.status(400).json({
        error: "Квиз ещё не опубликован. Автор должен нажать «Опубликовать» в списке квизов.",
      });
    }
    if (quiz._count.questions < 1) {
      return res.status(400).json({ error: "В квизе нет вопросов." });
    }

    if (quiz.deadlineAt && quiz.deadlineAt.getTime() < Date.now()) {
      return res.status(400).json({ error: "Дедлайн прохождения истёк." });
    }

    const finishedCount = await prisma.quizAttempt.count({
      where: {
        quizId,
        userId: session.userId,
        status: AttemptStatus.FINISHED,
      },
    });

    if (quiz.maxAttempts > 0 && finishedCount >= quiz.maxAttempts) {
      return res.status(400).json({
        error: `Исчерпан лимит попыток (${quiz.maxAttempts}).`,
      });
    }

    // Продолжить незавершённую попытку, если есть
    const existing = await prisma.quizAttempt.findFirst({
      where: {
        quizId,
        userId: session.userId,
        status: AttemptStatus.STARTED,
      },
      orderBy: { startedAt: "desc" },
    });

    if (existing) {
      return res.json({
        success: true,
        attemptId: existing.id,
        resumed: true,
        mode: quiz.mode,
        totalQuestions: quiz._count.questions,
      });
    }

    const attempt = await prisma.quizAttempt.create({
      data: {
        quizId,
        userId: session.userId,
        status: AttemptStatus.STARTED,
        totalQuestions: quiz._count.questions,
      },
    });

    return res.json({
      success: true,
      attemptId: attempt.id,
      resumed: false,
      mode: quiz.mode,
      totalQuestions: quiz._count.questions,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Не удалось начать попытку." });
  }
}

export async function submitAttemptHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  const quizId = firstParam(req.params.id);
  const attemptId = firstParam(req.params.attemptId);
  const body = req.body as { answers?: SubmitAnswer[] };

  if (!Array.isArray(body.answers)) {
    return res.status(400).json({ error: "Ожидается массив answers." });
  }

  try {
    const attempt = await prisma.quizAttempt.findUnique({
      where: { id: attemptId },
    });

    if (!attempt || attempt.quizId !== quizId || attempt.userId !== session.userId) {
      return res.status(404).json({ error: "Попытка не найдена." });
    }

    if (attempt.status !== AttemptStatus.STARTED) {
      return res.status(400).json({ error: "Попытка уже завершена." });
    }

    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: {
          include: { options: true },
        },
      },
    });

    if (!quiz) return res.status(404).json({ error: "Квиз не найден" });

    if (quiz.deadlineAt && quiz.deadlineAt.getTime() < Date.now()) {
      await prisma.quizAttempt.update({
        where: { id: attemptId },
        data: {
          status: AttemptStatus.EXPIRED,
          finishedAt: new Date(),
        },
      });
      return res.status(400).json({ error: "Дедлайн прохождения истёк." });
    }

    const answersByQ = new Map(
      body.answers.map((a) => [a.questionId, a] as const)
    );

    let score = 0;
    let correctCount = 0;
    const answerRows: {
      attemptId: string;
      questionId: string;
      optionIds: string[];
      textAnswer: string | null;
      isCorrect: boolean;
      points: number;
    }[] = [];

    for (const question of quiz.questions) {
      const submitted = answersByQ.get(question.id);
      const optionIds = submitted?.optionIds ?? [];
      const textAnswer = submitted?.textAnswer?.trim() ?? null;

      const correctOptionIds = question.options
        .filter((o) => o.isCorrect)
        .map((o) => o.id);

      let isCorrect = false;

      if (question.type === "text") {
        const correctTexts = question.options
          .filter((o) => o.isCorrect)
          .map((o) => o.text.trim().toLowerCase());
        isCorrect = Boolean(
          textAnswer &&
            correctTexts.some((t) => t === textAnswer.toLowerCase())
        );
      } else if (question.type === "multiple") {
        isCorrect = sameSet(optionIds, correctOptionIds);
      } else {
        // single / truth / default
        isCorrect =
          optionIds.length === 1 &&
          correctOptionIds.length === 1 &&
          optionIds[0] === correctOptionIds[0];
      }

      const points = isCorrect ? question.points : 0;
      if (isCorrect) correctCount += 1;
      score += points;

      answerRows.push({
        attemptId,
        questionId: question.id,
        optionIds,
        textAnswer,
        isCorrect,
        points,
      });
    }

    const finishedAt = new Date();
    const durationSec = Math.max(
      0,
      Math.round((finishedAt.getTime() - attempt.startedAt.getTime()) / 1000)
    );

    await prisma.$transaction([
      prisma.quizAnswer.deleteMany({ where: { attemptId } }),
      prisma.quizAnswer.createMany({ data: answerRows }),
      prisma.quizAttempt.update({
        where: { id: attemptId },
        data: {
          status: AttemptStatus.FINISHED,
          score,
          correctCount,
          totalQuestions: quiz.questions.length,
          durationSec,
          finishedAt,
        },
      }),
    ]);

    const xp = await awardQuizFinish(session.userId, {
      attemptId,
      score,
      correctCount,
      totalQuestions: quiz.questions.length,
    });

    return res.json({
      success: true,
      attemptId,
      score,
      correctCount,
      totalQuestions: quiz.questions.length,
      durationSec,
      maxPoints: quiz.questions.reduce((sum, q) => sum + q.points, 0),
      xpGained: xp.xpGained,
      level: xp.level,
      levelUp: xp.levelUp,
      newAchievements: xp.newAchievements,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Не удалось сохранить результат." });
  }
}

/** Мои результаты (для кабинета участника) */
export async function myAttemptsHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  try {
    const attempts = await prisma.quizAttempt.findMany({
      where: { userId: session.userId },
      orderBy: { startedAt: "desc" },
      include: {
        quiz: {
          select: {
            id: true,
            title: true,
            mode: true,
            pin: true,
          },
        },
      },
    });

    return res.json(attempts);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
}

/** История участника: плоский контракт для кабинета */
export async function userHistoryHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  try {
    const attempts = await prisma.quizAttempt.findMany({
      where: { userId: session.userId },
      orderBy: { startedAt: "desc" },
      include: {
        quiz: {
          select: { id: true, title: true, mode: true },
        },
      },
    });

    return res.json({
      items: attempts.map((attempt) => ({
        id: attempt.id,
        quizId: attempt.quiz.id,
        quizTitle: attempt.quiz.title,
        mode: attempt.quiz.mode,
        status: attempt.status,
        score: attempt.score,
        correctCount: attempt.correctCount,
        totalQuestions: attempt.totalQuestions,
        durationSec: attempt.durationSec,
        startedAt: attempt.startedAt.toISOString(),
        finishedAt: attempt.finishedAt ? attempt.finishedAt.toISOString() : null,
      })),
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Не удалось загрузить историю." });
  }
}

/** Сводка автора: созданные квизы, прохождения, средний балл */
export async function authorStatsHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { role: true },
    });
    if (!user || (user.role !== "AUTHOR" && user.role !== "ADMIN")) {
      return res.status(403).json({ error: "Раздел доступен только автору." });
    }

    const quizzes = await prisma.quiz.findMany({
      where: { authorId: session.userId },
      select: { id: true, status: true },
    });
    const published = quizzes.filter((quiz) => quiz.status === "PUBLISHED").length;

    if (quizzes.length === 0) {
      return res.json({
        quizzesCreated: 0,
        completions: 0,
        averageScore: null,
        published: 0,
      });
    }

    const aggregate = await prisma.quizAttempt.aggregate({
      where: {
        quizId: { in: quizzes.map((quiz) => quiz.id) },
        status: AttemptStatus.FINISHED,
      },
      _count: { _all: true },
      _avg: { score: true },
    });

    const completions = aggregate._count._all;
    const averageScore =
      completions > 0 && aggregate._avg.score != null
        ? Math.round(aggregate._avg.score)
        : null;

    return res.json({
      quizzesCreated: quizzes.length,
      completions,
      averageScore,
      published,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Не удалось собрать статистику." });
  }
}

/** Результаты квиза для автора */
export async function quizAttemptsHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  const quizId = firstParam(req.params.id);

  try {
    const quiz = await prisma.quiz.findUnique({ where: { id: quizId } });
    if (!quiz || quiz.authorId !== session.userId) {
      return res.status(404).json({ error: "Квиз не найден или нет доступа." });
    }

    const attempts = await prisma.quizAttempt.findMany({
      where: { quizId, status: AttemptStatus.FINISHED },
      orderBy: [{ score: "desc" }, { finishedAt: "asc" }],
      include: {
        user: { select: { id: true, nickname: true, name: true } },
      },
    });

    return res.json(attempts);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
}
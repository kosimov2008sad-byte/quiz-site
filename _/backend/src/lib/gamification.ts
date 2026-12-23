import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma.js";

export const LEVEL_THRESHOLDS = [0, 500, 1500, 3500, 7000, 12000] as const;

export const LEVEL_NAMES = [
  "Новичок",
  "Исследователь",
  "Знаток",
  "Мастер",
  "Легенда",
  "Гуру",
] as const;

export type LevelProgress = {
  level: number;
  levelName: string;
  xpTotal: number;
  xpIntoLevel: number;
  xpSpan: number;
  xpToNext: number;
};

export function levelFromXp(xpTotal: number): number {
  let level = 1;
  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xpTotal >= LEVEL_THRESHOLDS[i]) {
      level = i + 1;
      break;
    }
  }
  return Math.min(level, LEVEL_NAMES.length);
}

export function levelProgress(xpTotal: number): LevelProgress {
  const level = levelFromXp(xpTotal);
  const currentThreshold = LEVEL_THRESHOLDS[level - 1] ?? 0;
  const nextThreshold =
    LEVEL_THRESHOLDS[level] ?? LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1] + 5000;
  const xpSpan = Math.max(1, nextThreshold - currentThreshold);
  const xpIntoLevel = Math.max(0, xpTotal - currentThreshold);
  const xpToNext = Math.max(0, nextThreshold - xpTotal);
  return {
    level,
    levelName: LEVEL_NAMES[level - 1] ?? LEVEL_NAMES[0],
    xpTotal,
    xpIntoLevel,
    xpSpan,
    xpToNext,
  };
}

const ACHIEVEMENT_SEED = [
  {
    code: "first_finish",
    title: "Первый финиш",
    description: "Завершён первый квиз",
    icon: "01",
    xpReward: 50,
    sortOrder: 1,
  },
  {
    code: "streak_3",
    title: "На волне",
    description: "3 дня активности подряд",
    icon: "03",
    xpReward: 30,
    sortOrder: 2,
  },
  {
    code: "streak_7",
    title: "Железная привычка",
    description: "7 дней подряд",
    icon: "07",
    xpReward: 70,
    sortOrder: 3,
  },
  {
    code: "quiz_master",
    title: "Мастер квиза",
    description: "500+ XP за прохождения",
    icon: "⭐",
    xpReward: 0,
    sortOrder: 4,
  },
] as const;

export async function ensureAchievementCatalog() {
  for (const row of ACHIEVEMENT_SEED) {
    await prisma.achievement.upsert({
      where: { code: row.code },
      create: { ...row },
      update: {
        title: row.title,
        description: row.description,
        icon: row.icon,
        xpReward: row.xpReward,
        sortOrder: row.sortOrder,
      },
    });
  }
}

export async function ensureUserStats(userId: string) {
  return prisma.userStats.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
}

export type AwardXpResult = {
  granted: boolean;
  amount: number;
  xpTotal: number;
  level: number;
  levelUp: boolean;
  newAchievements: string[];
};

function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

async function unlockByCode(userId: string, code: string) {
  const achievement = await prisma.achievement.findUnique({ where: { code } });
  if (!achievement) return false;
  try {
    await prisma.userAchievement.create({
      data: { userId, achievementId: achievement.id },
    });
    if (achievement.xpReward > 0) {
      await awardXp(userId, {
        kind: "achievement_bonus",
        amount: achievement.xpReward,
        dedupeKey: `achievement:${code}:${userId}`,
      });
    }
    return true;
  } catch {
    return false;
  }
}

export async function awardXp(
  userId: string,
  input: {
    kind: string;
    amount: number;
    dedupeKey: string;
    metadata?: Prisma.InputJsonValue;
  }
): Promise<AwardXpResult> {
  await ensureUserStats(userId);

  if (input.amount <= 0) {
    const stats = await prisma.userStats.findUniqueOrThrow({ where: { userId } });
    return {
      granted: false,
      amount: 0,
      xpTotal: stats.xpTotal,
      level: stats.level,
      levelUp: false,
      newAchievements: [],
    };
  }

  try {
    await prisma.xpEvent.create({
      data: {
        userId,
        kind: input.kind,
        amount: input.amount,
        dedupeKey: input.dedupeKey,
        metadata: input.metadata ?? undefined,
      },
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code: string }).code === "P2002"
    ) {
      const stats = await prisma.userStats.findUnique({ where: { userId } });
      return {
        granted: false,
        amount: 0,
        xpTotal: stats?.xpTotal ?? 0,
        level: stats?.level ?? 1,
        levelUp: false,
        newAchievements: [],
      };
    }
    throw error;
  }

  const before = await prisma.userStats.findUniqueOrThrow({ where: { userId } });
  const stats = await prisma.userStats.update({
    where: { userId },
    data: { xpTotal: { increment: input.amount } },
  });

  const newLevel = levelFromXp(stats.xpTotal);
  const levelUp = newLevel > before.level;
  if (levelUp || stats.level !== newLevel) {
    await prisma.userStats.update({
      where: { userId },
      data: { level: newLevel },
    });
  }

  const newAchievements: string[] = [];
  if (stats.xpTotal >= 500 && (await unlockByCode(userId, "quiz_master"))) {
    newAchievements.push("quiz_master");
  }

  return {
    granted: true,
    amount: input.amount,
    xpTotal: stats.xpTotal,
    level: levelUp ? newLevel : stats.level,
    levelUp,
    newAchievements,
  };
}

export async function recordDailyActivity(userId: string): Promise<AwardXpResult | null> {
  const stats = await ensureUserStats(userId);
  const today = dayKey();
  const last = stats.lastActiveDate?.toISOString().slice(0, 10);
  if (last === today) return null;

  const yesterday = new Date();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayKey = dayKey(yesterday);

  let streakDays = 1;
  if (last === yesterdayKey) streakDays = stats.streakDays + 1;
  else if (last === today) streakDays = stats.streakDays;

  await prisma.userStats.update({
    where: { userId },
    data: {
      lastActiveDate: new Date(`${today}T12:00:00.000Z`),
      streakDays,
    },
  });

  const daily = await awardXp(userId, {
    kind: "daily_login",
    amount: 10,
    dedupeKey: `daily:${userId}:${today}`,
  });

  const unlocked: string[] = [];
  if (streakDays >= 3 && (await unlockByCode(userId, "streak_3"))) {
    unlocked.push("streak_3");
  }
  if (streakDays >= 7 && (await unlockByCode(userId, "streak_7"))) {
    unlocked.push("streak_7");
  }

  return { ...daily, newAchievements: [...daily.newAchievements, ...unlocked] };
}

export async function awardQuizFinish(
  userId: string,
  input: {
    attemptId: string;
    score: number;
    correctCount: number;
    totalQuestions: number;
  }
) {
  const results: AwardXpResult[] = [];
  const scoreXp = await awardXp(userId, {
    kind: "quiz_finish",
    amount: input.score,
    dedupeKey: `attempt:${input.attemptId}:finish`,
    metadata: { score: input.score },
  });
  results.push(scoreXp);

  const finishedCount = await prisma.quizAttempt.count({
    where: { userId, status: "FINISHED" },
  });
  if (finishedCount === 1) {
    const first = await awardXp(userId, {
      kind: "first_finish_bonus",
      amount: 50,
      dedupeKey: `first_finish:${userId}`,
    });
    results.push(first);
    await unlockByCode(userId, "first_finish");
  }

  if (input.correctCount >= 3 && input.totalQuestions >= 3) {
    results.push(
      await awardXp(userId, {
        kind: "hotstreak",
        amount: 25,
        dedupeKey: `attempt:${input.attemptId}:hotstreak`,
      })
    );
  }

  const totalXp = results.reduce((s, r) => s + (r.granted ? r.amount : 0), 0);
  const last = results[results.length - 1];
  return {
    xpGained: totalXp,
    level: last?.level ?? 1,
    levelUp: results.some((r) => r.levelUp),
    newAchievements: results.flatMap((r) => r.newAchievements),
  };
}
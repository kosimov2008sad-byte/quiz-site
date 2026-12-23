import type { Request, Response } from "express";
import { ThemeMode } from "@prisma/client";
import { z } from "zod";
import { getSessionFromRequest } from "./auth.js";
import { prisma } from "./prisma.js";
import {
  ensureAchievementCatalog,
  ensureUserStats,
  levelProgress,
  recordDailyActivity,
} from "./gamification.js";

const preferencesSchema = z.object({
  themeMode: z.enum(["light", "dark", "system"]).optional(),
});

export async function meStatsHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  try {
    await ensureAchievementCatalog();
    const stats = await ensureUserStats(session.userId);
    await recordDailyActivity(session.userId);

    const fresh = await prisma.userStats.findUnique({ where: { userId: session.userId } });
    if (!fresh) return res.status(500).json({ error: "Статистика недоступна." });

    return res.json({
      xpTotal: fresh.xpTotal,
      level: fresh.level,
      streakDays: fresh.streakDays,
      themeMode: fresh.themeMode,
      progress: levelProgress(fresh.xpTotal),
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Не удалось загрузить статистику." });
  }
}

export async function mePreferencesHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  try {
    const body = preferencesSchema.parse(req.body);
    if (!body.themeMode) {
      return res.status(400).json({ error: "Нечего обновлять." });
    }

    await ensureUserStats(session.userId);
    const updated = await prisma.userStats.update({
      where: { userId: session.userId },
      data: { themeMode: body.themeMode as ThemeMode },
      select: { themeMode: true },
    });

    return res.json({ success: true, themeMode: updated.themeMode });
  } catch (error) {
    console.error(error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.issues[0]?.message ?? "Неверные данные" });
    }
    return res.status(500).json({ error: "Не удалось сохранить настройки." });
  }
}

export async function meAchievementsHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  try {
    await ensureAchievementCatalog();
    const [catalog, unlocked] = await Promise.all([
      prisma.achievement.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.userAchievement.findMany({
        where: { userId: session.userId },
        select: { achievementId: true, unlockedAt: true },
      }),
    ]);
    const unlockedSet = new Map(unlocked.map((u) => [u.achievementId, u.unlockedAt]));

    return res.json({
      items: catalog.map((item) => ({
        code: item.code,
        title: item.title,
        description: item.description,
        icon: item.icon,
        xpReward: item.xpReward,
        unlocked: unlockedSet.has(item.id),
        unlockedAt: unlockedSet.get(item.id)?.toISOString() ?? null,
      })),
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Не удалось загрузить достижения." });
  }
}
import type { Request, Response } from "express";
import { prisma } from "./prisma.js";
import { getSessionFromRequest } from "./auth.js";
import { levelFromXp, levelProgress } from "./gamification.js";

type Period = "all" | "week";

type CacheEntry = { expires: number; payload: unknown };

const cache = new Map<string, CacheEntry>();
const CACHE_MS = 30_000;

function weekStartUtc() {
  const now = new Date();
  const day = now.getUTCDay();
  const diff = day === 0 ? 6 : day - 1;
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - diff);
  start.setUTCHours(0, 0, 0, 0);
  return start;
}

function cacheKey(period: Period, page: number, limit: number, search: string) {
  return `${period}:${page}:${limit}:${search}`;
}

function readCache<T>(key: string): T | null {
  const hit = cache.get(key);
  if (!hit || hit.expires < Date.now()) {
    cache.delete(key);
    return null;
  }
  return hit.payload as T;
}

function writeCache(key: string, payload: unknown) {
  cache.set(key, { expires: Date.now() + CACHE_MS, payload });
}

async function leaderboardAll(search: string, page: number, limit: number) {
  const where = search
    ? { user: { nickname: { contains: search, mode: "insensitive" as const } } }
    : {};

  const [rows, total] = await Promise.all([
    prisma.userStats.findMany({
      where,
      orderBy: [{ xpTotal: "desc" }, { level: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: { user: { select: { id: true, nickname: true, name: true } } },
    }),
    prisma.userStats.count({ where }),
  ]);

  return {
    items: rows.map((row, index) => ({
      rank: (page - 1) * limit + index + 1,
      userId: row.userId,
      nickname: row.user.nickname,
      name: row.user.name,
      xp: row.xpTotal,
      level: row.level,
      streakDays: row.streakDays,
    })),
    total,
    page,
    limit,
  };
}

async function leaderboardWeek(search: string, page: number, limit: number) {
  const start = weekStartUtc();
  const aggregated = await prisma.xpEvent.groupBy({
    by: ["userId"],
    where: { createdAt: { gte: start }, amount: { gt: 0 } },
    _sum: { amount: true },
    orderBy: { _sum: { amount: "desc" } },
  });

  const userIds = aggregated.map((row) => row.userId);
  const users = await prisma.user.findMany({
    where: {
      id: { in: userIds },
      ...(search
        ? { nickname: { contains: search, mode: "insensitive" } }
        : {}),
    },
    select: { id: true, nickname: true, name: true, stats: true },
  });
  const userMap = new Map(users.map((u) => [u.id, u]));

  const merged = aggregated
    .map((row) => {
      const user = userMap.get(row.userId);
      if (!user) return null;
      if (search && !user.nickname.toLowerCase().includes(search.toLowerCase())) {
        return null;
      }
      const xp = row._sum.amount ?? 0;
      return {
        userId: user.id,
        nickname: user.nickname,
        name: user.name,
        xp,
        level: user.stats?.level ?? levelFromXp(user.stats?.xpTotal ?? 0),
        streakDays: user.stats?.streakDays ?? 0,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  const total = merged.length;
  const slice = merged.slice((page - 1) * limit, page * limit);

  return {
    items: slice.map((row, index) => ({
      rank: (page - 1) * limit + index + 1,
      ...row,
    })),
    total,
    page,
    limit,
  };
}

export async function leaderboardHandler(req: Request, res: Response) {
  try {
    const period = req.query.period === "week" ? "week" : "all";
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const limit = Math.min(50, Math.max(10, Number(req.query.limit ?? 20) || 20));
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

    const key = cacheKey(period, page, limit, search);
    const cached = readCache<unknown>(key);
    if (cached) return res.json(cached);

    const data =
      period === "week"
        ? await leaderboardWeek(search, page, limit)
        : await leaderboardAll(search, page, limit);

    writeCache(key, data);
    return res.json(data);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Не удалось загрузить рейтинг." });
  }
}

export async function leaderboardMeHandler(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: "Вы не авторизованы." });

  try {
    const period = req.query.period === "week" ? "week" : "all";
    const stats = await prisma.userStats.findUnique({ where: { userId: session.userId } });
    if (!stats) {
      return res.json({ rank: null, xp: 0, level: 1, streakDays: 0, progress: levelProgress(0) });
    }

    if (period === "all") {
      const above = await prisma.userStats.count({
        where: {
          OR: [
            { xpTotal: { gt: stats.xpTotal } },
            { xpTotal: stats.xpTotal, level: { gt: stats.level } },
          ],
        },
      });
      return res.json({
        rank: above + 1,
        xp: stats.xpTotal,
        level: stats.level,
        streakDays: stats.streakDays,
        progress: levelProgress(stats.xpTotal),
      });
    }

    const start = weekStartUtc();
    const weekXp = await prisma.xpEvent.aggregate({
      where: { userId: session.userId, createdAt: { gte: start } },
      _sum: { amount: true },
    });
    const xp = weekXp._sum.amount ?? 0;
    const better = await prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint AS count FROM (
        SELECT "userId", SUM(amount) AS xp
        FROM "XpEvent"
        WHERE "createdAt" >= ${start}
        GROUP BY "userId"
        HAVING SUM(amount) > ${xp}
      ) t`;
    const rank = Number(better[0]?.count ?? 0n) + 1;

    return res.json({
      rank: xp > 0 ? rank : null,
      xp,
      level: stats.level,
      streakDays: stats.streakDays,
      progress: levelProgress(stats.xpTotal),
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Не удалось определить место в рейтинге." });
  }
}
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import type { Request, Response } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma.js";
import { ensureUserStats, recordDailyActivity } from "./gamification.js";

function dbErrorMessage(error: unknown): string {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P1000"
  ) {
    return "Не удалось войти в PostgreSQL: проверьте логин и пароль в backend/.env (DATABASE_URL).";
  }
  return "Ошибка сервера. Проверьте, что PostgreSQL запущен и DATABASE_URL в backend/.env верный.";
}

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "super-secret-vr-concept-key"
);

const SESSION_COOKIE = "session";
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const registerSchema = z.object({
  email: z.string().email("Неверный email"),
  name: z.string().min(2, "Имя слишком короткое"),
  nickname: z.string().min(3, "Псевдоним от 3 символов"),
  password: z.string().min(12, "Пароль должен быть не менее 12 символов"),
});

export type SessionPayload = { userId: string; role: string };

export async function getSessionFromRequest(
  req: Request
): Promise<SessionPayload | null> {
  const header = req.headers.authorization;
  const bearer =
    typeof header === "string" && header.startsWith("Bearer ")
      ? header.slice("Bearer ".length).trim()
      : null;
  const cookie = req.cookies?.[SESSION_COOKIE];
  const token = bearer || (typeof cookie === "string" ? cookie : null);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (typeof payload.userId !== "string" || typeof payload.role !== "string") return null;
    return { userId: payload.userId, role: payload.role };
  } catch {
    return null;
  }
}

function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE_MS,
    path: "/",
  });
}

async function createSessionToken(userId: string, role: string) {
  return new SignJWT({ userId, role })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(JWT_SECRET);
}

function publicUser(user: {
  id: string;
  name: string;
  nickname: string;
  role: string;
  email: string;
}) {
  return {
    id: user.id,
    name: user.name,
    nickname: user.nickname,
    role: user.role,
    email: user.email,
  };
}

export async function registerHandler(req: Request, res: Response) {
  try {
    const validData = registerSchema.parse(req.body);

    const existing = await prisma.user.findUnique({
      where: { email: validData.email },
    });
    if (existing) {
      return res.status(400).json({ error: "Аккаунт с таким email уже существует." });
    }

    const passwordHash = await bcrypt.hash(validData.password, 10);
    const user = await prisma.user.create({
      data: {
        email: validData.email,
        name: validData.name,
        nickname: validData.nickname,
        passwordHash,
        role: "USER",
      },
    });
    await ensureUserStats(user.id);

    const token = await createSessionToken(user.id, user.role);
    setSessionCookie(res, token);
    return res.json({ success: true, token, user: publicUser(user) });
  } catch (error) {
    console.error(error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.issues[0]?.message ?? "Неверные данные" });
    }
    return res.status(500).json({ error: dbErrorMessage(error) });
  }
}

export async function loginHandler(req: Request, res: Response) {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      return res.status(400).json({ error: "Введите email и пароль." });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: "Неверный email или пароль." });
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ error: "Неверный email или пароль." });
    }

    const token = await createSessionToken(user.id, user.role);
    setSessionCookie(res, token);
    await recordDailyActivity(user.id);
    return res.json({ success: true, token, user: publicUser(user) });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: dbErrorMessage(error) });
  }
}

export async function logoutHandler(_req: Request, res: Response) {
  res.clearCookie(SESSION_COOKIE, { path: "/" });
  return res.json({ success: true });
}

export async function meHandler(req: Request, res: Response) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return res.status(401).json(null);

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, name: true, nickname: true, role: true, email: true },
    });

    if (!user) return res.status(401).json(null);
    return res.json(user);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
}
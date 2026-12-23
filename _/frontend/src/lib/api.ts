import type { ThemeMode } from "./theme";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "";
const TOKEN_KEY = "vr-concept-token";

let memoryToken: string | null = null;
let tokenLoaded = false;

export function getAuthToken() {
  if (!tokenLoaded && typeof window !== "undefined") {
    memoryToken = window.localStorage.getItem(TOKEN_KEY);
    tokenLoaded = true;
  }
  return memoryToken;
}

export function setAuthToken(token: string | null) {
  memoryToken = token;
  tokenLoaded = true;
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}

const API_DOWN =
  "Не удалось связаться с API. Запустите npm run dev из папки _ и проверьте backend/.env.";

async function readJson(res: Response) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

async function apiFetch(path: string, init?: RequestInit) {
  const token = getAuthToken();
  const res = await fetch(`${apiBase}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  return res;
}

export type ApiUser = {
  id: string;
  name: string;
  nickname: string;
  role: string;
  email?: string;
};

export type QuizMode = "LIVE" | "SELF_PACED";

export type PublicQuiz = {
  id: string;
  title: string;
  description: string | null;
  mode: QuizMode;
  status: string;
  pin: string | null;
  deadlineAt: string | null;
  maxAttempts: number;
  createdAt: string;
  updatedAt: string;
  author: { id: string; name: string; nickname: string };
  _count: { questions: number };
};

export type PlayQuiz = {
  id: string;
  title: string;
  description: string | null;
  mode: QuizMode;
  status: string;
  authorId?: string;
  pin: string | null;
  deadlineAt: string | null;
  maxAttempts: number;
  questions: {
    id: string;
    title: string;
    prompt: string;
    type: string;
    seconds: number;
    points: number;
    order: number;
    options: { id: string; text: string; order: number }[];
  }[];
};

export type AuthSession = {
  success: true;
  token?: string;
  user?: ApiUser;
};

function storeSession(json: { token?: string }) {
  if (typeof json.token === "string" && json.token) setAuthToken(json.token);
}

export async function registerUser(data: {
  email: string;
  name: string;
  nickname: string;
  password: string;
}): Promise<AuthSession | { error: string }> {
  try {
    const res = await apiFetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
    const json = await readJson(res);
    if (!res.ok) return { error: json?.error ?? "Ошибка регистрации" };
    storeSession(json ?? {});
    return { success: true, token: json?.token, user: json?.user };
  } catch {
    return { error: API_DOWN };
  }
}

export async function loginUser(
  email: string,
  password: string
): Promise<AuthSession | { error: string }> {
  try {
    const res = await apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    const json = await readJson(res);
    if (!res.ok) return { error: json?.error ?? "Ошибка входа" };
    storeSession(json ?? {});
    return { success: true, token: json?.token, user: json?.user };
  } catch {
    return { error: API_DOWN };
  }
}

export async function logoutUser() {
  try {
    await apiFetch("/api/auth/logout", { method: "POST" });
  } finally {
    setAuthToken(null);
  }
}

export async function getMe(): Promise<ApiUser | null> {
  try {
    const res = await apiFetch("/api/auth/me");
    if (res.status === 401 && getAuthToken()) {
      setAuthToken(null);
      const retry = await apiFetch("/api/auth/me");
      if (!retry.ok) return null;
      const user = await readJson(retry);
      return user && typeof user === "object" && "id" in user ? (user as ApiUser) : null;
    }
    if (!res.ok) return null;
    const user = await readJson(res);
    return user && typeof user === "object" && "id" in user ? (user as ApiUser) : null;
  } catch {
    return null;
  }
}

export async function createQuiz(input: {
  title: string;
  description?: string;
  mode?: QuizMode;
  deadlineAt?: string | null;
  maxAttempts?: number;
}) {
  const res = await apiFetch("/api/quizzes", {
    method: "POST",
    body: JSON.stringify(input),
  });
  const json = await res.json();
  if (!res.ok) return { error: json.error ?? "Ошибка создания" };
  return json as {
    success: true;
    quizId: string;
    pin: string;
    mode: QuizMode;
    status: string;
  };
}

export async function addQuestion(
  quizId: string,
  questionData: {
    title: string;
    type: string;
    seconds: number;
    points: number;
    options: { text: string; isCorrect: boolean }[];
  }
) {
  const res = await apiFetch(`/api/quizzes/${quizId}/questions`, {
    method: "POST",
    body: JSON.stringify(questionData),
  });
  const json = await res.json();
  if (!res.ok) return { error: json.error ?? "Ошибка сохранения" };
  return { success: true as const, questionId: json.questionId as string };
}

export async function deleteQuiz(quizId: string) {
  const res = await apiFetch(`/api/quizzes/${quizId}`, { method: "DELETE" });
  const json = await res.json();
  if (!res.ok) return { error: json.error ?? "Не удалось удалить" };
  return { success: true as const };
}

export async function deleteQuestion(quizId: string, questionId: string) {
  const res = await apiFetch(`/api/quizzes/${quizId}/questions/${questionId}`, {
    method: "DELETE",
  });
  const json = await res.json();
  if (!res.ok) return { error: json.error ?? "Не удалось удалить" };
  return { success: true as const };
}

export async function updateQuiz(
  quizId: string,
  input: {
    title?: string;
    description?: string;
    mode?: QuizMode;
    deadlineAt?: string | null;
    maxAttempts?: number;
  }
) {
  const res = await apiFetch(`/api/quizzes/${quizId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  const json = await res.json();
  if (!res.ok) return { error: json.error ?? "Не удалось сохранить настройки" };
  return { success: true as const, quiz: json.quiz };
}

export async function updateQuestion(
  quizId: string,
  questionId: string,
  questionData: {
    title: string;
    type: string;
    seconds: number;
    points: number;
    options: { text: string; isCorrect: boolean }[];
  }
) {
  const res = await apiFetch(`/api/quizzes/${quizId}/questions/${questionId}`, {
    method: "PATCH",
    body: JSON.stringify(questionData),
  });
  const json = await res.json();
  if (!res.ok) return { error: json.error ?? "Не удалось обновить вопрос" };
  return { success: true as const };
}

export async function publishQuiz(quizId: string) {
  const res = await apiFetch(`/api/quizzes/${quizId}/publish`, { method: "POST" });
  const json = await res.json();
  if (!res.ok) return { error: json.error ?? "Ошибка публикации" };
  return json as { success: true; quiz: { id: string; pin: string; status: string; mode: QuizMode } };
}

/** Задача 7: каталог на главной */
export async function listPublicQuizzes(mode?: QuizMode): Promise<PublicQuiz[]> {
  const q = mode ? `?mode=${mode}` : "";
  const res = await apiFetch(`/api/quizzes/public${q}`, { cache: "no-store" });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function getQuizForPlay(quizId: string): Promise<PlayQuiz | { error: string }> {
  const res = await apiFetch(`/api/quizzes/${quizId}`);
  const json = await res.json();
  if (!res.ok) return { error: json.error ?? "Ошибка загрузки" };
  return json as PlayQuiz;
}

export async function getQuizForAuthor(quizId: string) {
  const res = await apiFetch(`/api/quizzes/${quizId}?view=author`);
  const json = await res.json();
  if (!res.ok) return { error: json.error ?? "Ошибка загрузки" };
  return json;
}

/** Задача 8: вход по PIN — расширенный ответ */
export async function lookupPin(pin: string) {
  const res = await apiFetch(`/api/pin?pin=${encodeURIComponent(pin)}`);
  const json = await res.json();
  if (!res.ok) return { error: json.error ?? "PIN не найден" };
  return json as {
    id: string;
    title: string;
    mode: QuizMode;
    status: string;
    pin: string;
    deadlineAt: string | null;
    maxAttempts: number;
    _count: { questions: number };
  };
}

export async function startAttempt(quizId: string) {
  const res = await apiFetch(`/api/quizzes/${quizId}/attempts`, { method: "POST" });
  const json = await res.json();
  if (!res.ok) return { error: json.error ?? "Не удалось начать" };
  return json as {
    success: true;
    attemptId: string;
    resumed: boolean;
    mode: QuizMode;
    totalQuestions: number;
  };
}

export async function submitAttempt(
  quizId: string,
  attemptId: string,
  answers: { questionId: string; optionIds?: string[]; textAnswer?: string }[]
) {
  const res = await apiFetch(`/api/quizzes/${quizId}/attempts/${attemptId}/submit`, {
    method: "POST",
    body: JSON.stringify({ answers }),
  });
  const json = await res.json();
  if (!res.ok) return { error: json.error ?? "Не удалось сохранить результат" };
  return json as {
    success: true;
    attemptId: string;
    score: number;
    correctCount: number;
    totalQuestions: number;
    durationSec: number;
    maxPoints: number;
    xpGained?: number;
    level?: number;
    levelUp?: boolean;
    newAchievements?: string[];
  };
}

export type HistoryItem = {
  id: string;
  quizId: string;
  quizTitle: string;
  mode: QuizMode;
  status: "STARTED" | "FINISHED" | "EXPIRED";
  score: number;
  correctCount: number;
  totalQuestions: number;
  durationSec: number | null;
  startedAt: string;
  finishedAt: string | null;
};

export type AuthorStats = {
  quizzesCreated: number;
  completions: number;
  averageScore: number | null;
  published: number;
};

export type AuthorQuiz = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  mode: QuizMode;
  pin: string | null;
  deadlineAt: string | null;
  createdAt: string;
  _count?: { questions: number; attempts: number };
};

function isHistoryItem(value: unknown): value is HistoryItem {
  if (!value || typeof value !== "object") return false;
  const item = value as HistoryItem;
  return (
    typeof item.id === "string" &&
    typeof item.quizId === "string" &&
    typeof item.quizTitle === "string" &&
    typeof item.score === "number" &&
    typeof item.correctCount === "number" &&
    typeof item.totalQuestions === "number" &&
    typeof item.startedAt === "string"
  );
}

export async function getUserHistory(): Promise<{ items: HistoryItem[] } | { error: string }> {
  const res = await apiFetch("/api/user/history");
  const json = await res.json().catch(() => null);
  if (res.status === 401) return { error: "Сессия истекла. Войдите снова." };
  if (!res.ok) return { error: (json && json.error) || "Не удалось загрузить историю." };
  const items = Array.isArray(json?.items) ? json.items.filter(isHistoryItem) : [];
  return { items };
}

function isAuthorStats(value: unknown): value is AuthorStats {
  if (!value || typeof value !== "object") return false;
  const stats = value as AuthorStats;
  return (
    typeof stats.quizzesCreated === "number" &&
    typeof stats.completions === "number" &&
    typeof stats.published === "number" &&
    (stats.averageScore === null || typeof stats.averageScore === "number")
  );
}

export async function getAuthorStats(): Promise<{ stats: AuthorStats } | { error: string }> {
  const res = await apiFetch("/api/author/stats");
  const json = await res.json().catch(() => null);
  if (!res.ok) return { error: (json && json.error) || "Не удалось загрузить статистику." };
  if (!isAuthorStats(json)) return { error: "Сервер вернул неожиданный формат статистики." };
  return { stats: json };
}

export async function listAuthorQuizzes(
  authorId: string
): Promise<{ quizzes: AuthorQuiz[] } | { error: string }> {
  const res = await apiFetch(`/api/quizzes?authorId=${encodeURIComponent(authorId)}`);
  const json = await res.json().catch(() => null);
  if (!res.ok) return { error: (json && json.error) || "Не удалось загрузить квизы." };
  return { quizzes: Array.isArray(json) ? (json as AuthorQuiz[]) : [] };
}

export async function getMyAttempts() {
  const res = await apiFetch("/api/me/attempts");
  if (!res.ok) return [];
  return res.json();
}

export async function getQuizAttempts(quizId: string) {
  const res = await apiFetch(`/api/quizzes/${quizId}/attempts`);
  if (!res.ok) return { error: "Нет доступа" };
  return res.json();
}

export type LevelProgress = {
  level: number;
  levelName: string;
  xpTotal: number;
  xpIntoLevel: number;
  xpSpan: number;
  xpToNext: number;
};

export type UserStats = {
  xpTotal: number;
  level: number;
  streakDays: number;
  themeMode: ThemeMode;
  progress: LevelProgress;
};

export type AchievementItem = {
  code: string;
  title: string;
  description: string;
  icon: string;
  xpReward: number;
  unlocked: boolean;
  unlockedAt: string | null;
};

export type LeaderboardRow = {
  rank: number;
  userId: string;
  nickname: string;
  name: string;
  xp: number;
  level: number;
  streakDays: number;
};

export async function getMeStats(): Promise<UserStats | null> {
  const res = await apiFetch("/api/me/stats");
  if (!res.ok) return null;
  return res.json();
}

export async function updateThemePreference(themeMode: ThemeMode) {
  await apiFetch("/api/me/preferences", {
    method: "PATCH",
    body: JSON.stringify({ themeMode }),
  });
}

export async function getMyAchievements(): Promise<AchievementItem[]> {
  const res = await apiFetch("/api/me/achievements");
  if (!res.ok) return [];
  const json = await res.json();
  return Array.isArray(json?.items) ? (json.items as AchievementItem[]) : [];
}

export async function getLeaderboard(params: {
  period: "all" | "week";
  page?: number;
  search?: string;
}): Promise<
  | { items: LeaderboardRow[]; total: number; page: number; limit: number }
  | { error: string }
> {
  const q = new URLSearchParams({ period: params.period, page: String(params.page ?? 1) });
  if (params.search) q.set("search", params.search);
  const res = await apiFetch(`/api/leaderboard?${q}`);
  if (!res.ok) return { error: "Не удалось загрузить рейтинг." };
  return res.json();
}

export async function getLeaderboardMe(period: "all" | "week") {
  const res = await apiFetch(`/api/leaderboard/me?period=${period}`);
  if (!res.ok) return null;
  return res.json() as Promise<{
    rank: number | null;
    xp: number;
    level: number;
    streakDays: number;
    progress: LevelProgress;
  }>;
}
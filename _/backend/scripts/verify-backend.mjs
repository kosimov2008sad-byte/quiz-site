/**
 * Проверка бэкенда (задачи 4–5). Запуск: node scripts/verify-backend.mjs
 * Нужен запущенный backend (:4000) и PostgreSQL.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.API_BASE ?? "http://localhost:4000";
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const checks = [];

function ok(name, detail) {
  checks.push({ name, ok: true, detail });
  console.log(`✓ ${name}: ${detail}`);
}
function fail(name, detail) {
  checks.push({ name, ok: false, detail });
  console.log(`✗ ${name}: ${detail}`);
}

// --- HTTP без авторизации ---
const health = await fetch(`${BASE}/health`).then((r) => r.json());
if (health.ok) ok("health", BASE);
else fail("health", JSON.stringify(health));

const pub = await fetch(`${BASE}/api/quizzes/public`).then((r) => r.json());
if (Array.isArray(pub)) ok("GET /api/quizzes/public", `массив, длина ${pub.length}`);
else fail("GET /api/quizzes/public", JSON.stringify(pub));

const quizWithPin = await prisma.quiz.findFirst({ where: { pin: { not: null } } });
if (quizWithPin?.pin) {
  const pinRes = await fetch(`${BASE}/api/pin?pin=${quizWithPin.pin}`);
  const pinJson = await pinRes.json();
  if (pinRes.ok && pinJson.id)
    ok("GET /api/pin", `${quizWithPin.pin} → ${pinJson.title}`);
  else if (quizWithPin.status !== "PUBLISHED")
    ok("GET /api/pin (draft)", `квиз в DRAFT — PIN 404 ожидаемо до publish`);
  else fail("GET /api/pin", JSON.stringify(pinJson));
} else fail("pin в БД", "нет квиза с pin");

// --- Схема БД (задача 4–5) ---
const modes = await prisma.quiz.groupBy({ by: ["mode"], _count: true });
if (modes.length > 0) ok("Quiz.mode enum", modes.map((m) => `${m.mode}:${m._count}`).join(", "));
else fail("Quiz.mode", "нет квизов");

const attemptCount = await prisma.quizAttempt.count();
ok("QuizAttempt таблица", `записей: ${attemptCount}`);

const tables = await prisma.$queryRaw`
  SELECT table_name FROM information_schema.tables
  WHERE table_schema = 'public' AND table_name IN ('QuizAnswer')
`;
if (tables.length) ok("QuizAnswer таблица", "есть");

// --- Защищённые эндпоинты без cookie ---
const startRes = await fetch(`${BASE}/api/quizzes/fake/attempts`, { method: "POST" });
if (startRes.status === 401) ok("POST attempts требует auth", "401");
else fail("POST attempts auth", String(startRes.status));

await prisma.$disconnect();
console.log("\n--- Итог ---");
const bad = checks.filter((c) => !c.ok);
if (bad.length === 0) console.log("Автопроверка пройдена. Ручной тест: см. API.md");
else console.log("Есть ошибки:", bad.length);
process.exit(bad.length ? 1 : 0);
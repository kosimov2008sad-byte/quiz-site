import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import {
  loginHandler,
  logoutHandler,
  meHandler,
  registerHandler,
} from "./lib/auth.js";
import {
  addQuestionHandler,
  createQuizHandler,
  getQuizHandler,
  listPublicQuizzesHandler,
  listQuizzesHandler,
  pinLookupHandler,
  publishQuizHandler,
  updateQuizHandler,
  updateQuestionHandler,
  deleteQuizHandler,
  deleteQuestionHandler,
} from "./lib/quizzes.js";
import {
  authorStatsHandler,
  myAttemptsHandler,
  quizAttemptsHandler,
  startAttemptHandler,
  submitAttemptHandler,
  userHistoryHandler,
} from "./lib/attempts.js";
import { leaderboardHandler, leaderboardMeHandler } from "./lib/leaderboard.js";
import {
  meAchievementsHandler,
  mePreferencesHandler,
  meStatsHandler,
} from "./lib/stats.js";
import { ensureAchievementCatalog } from "./lib/gamification.js";

const app = express();
const port = Number(process.env.PORT ?? 4000);
const frontendOrigin = process.env.FRONTEND_URL ?? "http://localhost:3000";

app.use(
  cors({
    origin: frontendOrigin,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/auth/register", registerHandler);
app.post("/api/auth/login", loginHandler);
app.post("/api/auth/logout", logoutHandler);
app.get("/api/auth/me", meHandler);

app.get("/api/quizzes/public", listPublicQuizzesHandler);
app.get("/api/quizzes", listQuizzesHandler);
app.post("/api/quizzes", createQuizHandler);
app.get("/api/quizzes/:id", getQuizHandler);
app.post("/api/quizzes/:id/publish", publishQuizHandler);
app.patch("/api/quizzes/:id", updateQuizHandler);
app.post("/api/quizzes/:id/questions", addQuestionHandler);
app.patch("/api/quizzes/:id/questions/:questionId", updateQuestionHandler);
app.delete("/api/quizzes/:id/questions/:questionId", deleteQuestionHandler);
app.delete("/api/quizzes/:id", deleteQuizHandler);

app.post("/api/quizzes/:id/attempts", startAttemptHandler);
app.post("/api/quizzes/:id/attempts/:attemptId/submit", submitAttemptHandler);
app.get("/api/quizzes/:id/attempts", quizAttemptsHandler);
app.get("/api/me/attempts", myAttemptsHandler);
app.get("/api/user/history", userHistoryHandler);
app.get("/api/author/stats", authorStatsHandler);

app.get("/api/me/stats", meStatsHandler);
app.patch("/api/me/preferences", mePreferencesHandler);
app.get("/api/me/achievements", meAchievementsHandler);
app.get("/api/leaderboard", leaderboardHandler);
app.get("/api/leaderboard/me", leaderboardMeHandler);

app.get("/api/pin", pinLookupHandler);

void ensureAchievementCatalog();

app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
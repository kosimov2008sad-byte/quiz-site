# VR Concept API (для фронтенда)

База: `http://localhost:4000`  
Фронт проксирует `/api/*` → бэкенд. Cookies с `credentials: "include"`.

## Режимы квиза

| `mode` | Смысл | UI (задачи 6–8) |
|--------|--------|------------------|
| `LIVE` | Быстрый квиз | PIN + таймер на вопрос |
| `SELF_PACED` | Самостоятельный | Свой темп, дедлайн, попытки |

Статусы: `DRAFT` → `PUBLISHED` (после `POST .../publish`). Черновики видны только автору (сессия + владелец).

### PIN (код входа)

**Назначение:** шестизначный код, который участник вводит на экране «Войти по PIN», чтобы открыть **опубликованный** квиз без поиска в каталоге. Организатор копирует PIN из кабинета автора после создания квиза.

- PIN **не** отдаётся в режиме прохождения (`GET /api/quizzes/:id`) и **не** попадает в публичный каталог.
- По PIN находят только квизы со статусом `PUBLISHED`; для черновика ответ такой же, как «не найден» (без утечки статуса).
- После первого завершённого прохождения вопросы квиза **нельзя** менять или удалять — иначе ломается связь с сохранёнными ответами и баллами.

---

## Квизы

### `POST /api/quizzes` (AUTHOR)
```json
{
  "title": "Мир VR",
  "description": "...",
  "mode": "LIVE",
  "deadlineAt": null,
  "maxAttempts": 1
}
```
Ответ: `{ success, quizId, pin, mode, status }` — **сразу покажите PIN автору** (задача 8).

### `GET /api/quizzes?authorId=...` (AUTHOR, только свои)
Нужна сессия; `authorId` должен совпадать с текущим пользователем. Иначе `403` — чужие черновики и PIN недоступны.
Список (+ `_count.questions`, `_count.attempts`, `pin`, `mode`).

### `GET /api/quizzes/public?mode=LIVE|SELF_PACED`
Каталог для **главной** (задача 7). Только `PUBLISHED`.

### `GET /api/quizzes/:id`
Режим участника: **без** `isCorrect` у вариантов.

### `GET /api/quizzes/:id?view=author`
Полный квиз с ключами (только автор). Дополнительно: `finishedAttemptsCount`, `questionsLocked` (true, если есть завершённые попытки).

### `POST /api/quizzes/:id/publish`
Публикация. Нужен ≥1 вопрос. После этого квиз на главной и по PIN.

### `PATCH /api/quizzes/:id` (AUTHOR)
Обновление названия, описания, `maxAttempts`, `deadlineAt`. Режим `mode` — только пока статус `DRAFT`.

### `PATCH /api/quizzes/:id/questions/:questionId` (AUTHOR)
Обновление текста, баллов, вариантов и верного ответа. **409**, если `questionsLocked` (есть завершённые прохождения).

### `DELETE /api/quizzes/:id/questions/:questionId` (AUTHOR)
Удаление вопроса. **409**, если `questionsLocked`.

### `POST /api/quizzes/:id/questions`
```json
{
  "title": "Вопрос",
  "type": "single",
  "seconds": 30,
  "points": 100,
  "options": [{ "text": "А", "isCorrect": true }, { "text": "Б", "isCorrect": false }]
}
```

### `GET /api/pin?pin=482916`
Поиск **опубликованного** квиза по коду для экрана входа. Ответ: `id`, `title`, `mode`, `pin`, `_count.questions`, …

---

## Результаты (задача 5)

### `POST /api/quizzes/:id/attempts`
Старт / продолжение попытки. Нужна авторизация.  
Ответ: `{ attemptId, resumed, mode, totalQuestions }`.

### `POST /api/quizzes/:id/attempts/:attemptId/submit`
Серверный подсчёт баллов:
```json
{
  "answers": [
    { "questionId": "...", "optionIds": ["opt1"] },
    { "questionId": "...", "textAnswer": "ответ" }
  ]
}
```
Ответ: `{ score, correctCount, totalQuestions, durationSec, maxPoints, xpGained?, level?, levelUp?, newAchievements? }`.

### `GET /api/me/attempts`
История участника.

### `GET /api/me/stats`
XP, уровень, прогресс до следующего уровня, стрик, счётчики финишей.

### `PATCH /api/me/preferences`
```json
{ "themeMode": "LIGHT" | "DARK" | "SYSTEM" }
```

### `GET /api/me/achievements`
Список достижений: разблокированные и доступные.

### `GET /api/leaderboard?period=all|week&page=1&search=`
Таблица рейтинга (пагинация, поиск по псевдониму).

### `GET /api/leaderboard/me?period=all|week`
Ваше место в рейтинге (нужна авторизация).

### `GET /api/quizzes/:id/attempts`
Таблица результатов для автора (лидерборд).

---

## Готовые хелперы на фронте

Файл: `frontend/src/lib/api.ts`

- `listPublicQuizzes()` — главная  
- `createQuiz({ title, mode })` — создание + PIN  
- `publishQuiz(id)`  
- `lookupPin(pin)`  
- `startAttempt` / `submitAttempt` — прохождение  
- `getMyAttempts` / `getQuizAttempts`
- `getMeStats` / `updateThemePreference` / `getMyAchievements`
- `getLeaderboard` / `getLeaderboardMe`

Сценарий прохождения (задача 6):
1. `startAttempt(quizId)` → `attemptId`
2. Показать вопросы из `getQuizForPlay` (без правильных ответов)
3. В конце `submitAttempt(quizId, attemptId, answers)` → показать `score`

Сценарий PIN (задача 8):
1. После create / в карточке автора показать `pin`
2. Участник: `/pin` → `lookupPin` → `/play/:id`

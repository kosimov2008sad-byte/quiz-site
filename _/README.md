# VR Concept — квиз-платформа

Стек: **Next.js** (frontend, порт 3000) + **Express + Prisma** (backend, порт 4000) + **PostgreSQL**.

Структура репозитория:

| Папка | Назначение |
|--------|------------|
| `frontend/` | Сайт, кабинет, прохождение квизов |
| `backend/` | API, авторизация, база данных |
| `package.json` (корень) | Одна команда `npm run dev` для обоих сервисов |

Контракт API: `backend/API.md`

---

## Запуск в Visual Studio Code

### 1. Установить программы

- [Node.js](https://nodejs.org/) LTS (20+)
- [PostgreSQL](https://www.postgresql.org/download/windows/) (или pgAdmin в комплекте)
- VS Code

Полезные расширения VS Code (по желанию): **ESLint**, **Prisma**, **PostgreSQL** (cweijan).

### 2. Открыть проект

1. **File → Open Folder…**
2. Выберите папку `vr-concept` (ту, где лежат `frontend` и `backend`).

### 3. PostgreSQL — база данных

1. Запустите PostgreSQL (служба `postgresql-x64-*` в Windows).
2. В **pgAdmin** или **psql** создайте базу, если её ещё нет:

```sql
CREATE DATABASE vrconcept;
```

3. Запомните логин (часто `postgres`) и **пароль**, который задали при установке Postgres.

### 4. Настройка `backend\.env`

В папке `backend` создайте файл **`.env`** (можно скопировать из `.env.example`):

```env
DATABASE_URL="postgresql://postgres:ВАШ_ПАРОЛЬ@localhost:5432/vrconcept?schema=public"
JWT_SECRET="super-secret-key-for-vr-concept"
PORT=4000
FRONTEND_URL="http://localhost:3000"
```

Замените `ВАШ_ПАРОЛЬ` на реальный пароль. Ошибка `P1000` при старте почти всегда значит неверный пароль или база не создана.

**Подключение в pgAdmin:** Servers → PostgreSQL → Databases → `vrconcept`. Те же хост `localhost`, порт `5432`, пользователь и пароль, что в `DATABASE_URL`.

### 5. Установка зависимостей и миграции

В VS Code: **Terminal → New Terminal** (корень проекта):

```bash
npm run install:all
```

Применить схему БД (один раз или после изменений Prisma):

```bash
cd backend
npm run prisma:migrate
cd ..
```

### 6. Запуск

В корне проекта:

```bash
npm run dev
```

| Сервис | URL |
|--------|-----|
| Сайт | http://localhost:3000 |
| API | http://localhost:4000 |

Остановка: `Ctrl+C` в терминале.

**Через VS Code:** **Terminal → Run Task…** → **vr-concept: dev** (если настроен `.vscode/tasks.json`).

### 7. Роль автора (создание квизов)

1. Зарегистрируйтесь на сайте.
2. В pgAdmin выполните (подставьте свой email):

```sql
UPDATE "User" SET role = 'AUTHOR' WHERE email = 'your@email.com';
```

3. Выйдите и войдите снова → раздел автора и создание квизов.

---

## Частые проблемы

| Симптом | Что проверить |
|---------|----------------|
| `P1000` / нет связи с БД | `DATABASE_URL`, служба PostgreSQL, база `vrconcept` |
| API 404 с фронта | Запущен ли `npm run dev` целиком (и backend, и frontend) |
| Порт занят | Закройте старый терминал с `npm run dev` или процессы на 3000/4000 |

## Скрипты

| Команда | Действие |
|---------|----------|
| `npm run install:all` | Установка пакетов в корне, backend и frontend + Prisma generate |
| `npm run dev` | Backend + frontend одновременно |
| `npm run dev:backend` | Только API |
| `npm run dev:frontend` | Только сайт |
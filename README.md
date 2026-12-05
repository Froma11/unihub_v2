# UniHub v2 — Публічна мульти-тенантна платформа для студентських груп

Публічна версія UniHub з ізольованими просторами груп на **PostgreSQL 16 + Row-Level Security (RLS)**, ролями (`owner`, `moderator`, `member`), запрошеннями за посиланням `/join/:code`, а також підтримкою входу через Email/пароль, Google OAuth та Telegram.

## Структура проєкту

- `server/` — TypeScript + Fastify + PostgreSQL (`pg`) бекенд, міграції, RBAC, SSE, багаторегіональний моніторинг повітряних тривог.
- `client/` — React 18 + TypeScript + Vite + TailwindCSS фронтенд.
- `.github/workflows/deploy.yml` — автоматичний деплой на `beta.nofuture.me` (`/var/www/unihub-v2`).

## Локальний запуск

### 1. Сервер
```bash
cd server
cp .env.example .env
npm install
npm run migrate
npm run dev
```

### 2. Клієнт
```bash
cd client
npm install
npm run dev
```

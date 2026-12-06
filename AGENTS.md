# UniHub v2 (`beta.nofuture.me`) — Инструкция для агентов и разработчиков

Этот документ описывает архитектуру проекта, правила изоляции продакшена, работу с базой данных, деплой через GitHub Actions и порядок внесения обновлений.

---

## 1. Общая информация и окружение

- **Репозиторий:** `https://github.com/Froma11/unihub_v2.git` (ветка `main`)
- **Боевой бета-домен:** `https://beta.nofuture.me`
- **Сервер (VPS):** Contabo `75.119.157.81` (пользователь `ubuntu`)
- **Путь приложения на VPS:** `/var/www/unihub-v2/`
  - `/var/www/unihub-v2/client/dist` — собранный фронтенд (Nginx root)
  - `/var/www/unihub-v2/server` — скомпилированный бэкенд (`dist/`), `migrations/`, `node_modules/`
  - `/var/www/unihub-v2/uploads` — загруженные пользователями файлы (`UPLOAD_DIR`), НЕ затирается при деплое
  - `/var/www/unihub-v2/.env` — переменные окружения (права `0600`), хранит пароли БД, `SESSION_SECRET`, Google OAuth, Telegram `@UniHubAuthBot` и др., НЕ хранится в Git и НЕ перезаписывается при деплое
- **Systemd-сервис:** `unihub-v2-api.service` (`127.0.0.1:5050`, запускает `/usr/bin/node /var/www/unihub-v2/server/dist/index.js`)
- **Nginx-конфиг:** `/etc/nginx/sites-available/beta.nofuture.me` (`client_max_body_size 15M`, `/api/` -> `127.0.0.1:5050`, SSE с отключённой буферизацией)

---

## 2. Критические правила изоляции (НЕ ТРОГАТЬ ПРОД!)

На том же VPS параллельно работает основной рабочий сайт `https://nofuture.me` и `https://zero.nofuture.me`.

**Категорически запрещено изменять, останавливать или удалять:**
- файлы и папки `/var/www/html`, `/var/www/data`, `/var/www/server.py`, `/var/www/zoom_checker.cjs`, `/var/www/zero`
- конфиги Nginx `default` и `zero.nofuture.me`
- сервис `unihub-api.service`
- базу данных основного сайта и любые процессы на портах `3005`, `4000`, `5000`

Всё, что относится к UniHub v2, полностью изолировано в:
- домене `beta.nofuture.me`
- папке `/var/www/unihub-v2`
- БД PostgreSQL `unihub_v2`
- сервисе `unihub-v2-api` и порту `5050`

---

## 3. Структура репозитория

```text
unihub_v2/
├── .github/workflows/deploy.yml   # Автоматический CI/CD деплой на beta.nofuture.me
├── AGENTS.md                      # Эта документация
├── client/                        # Фронтенд: React 18 + TypeScript + Vite + Tailwind CSS
│   └── src/
│       ├── api/client.ts          # API-клиент (/api/* с credentials: include)
│       ├── context/AuthContext.tsx# Авторизация + живой счётчик времени на сайте
│       ├── hooks/
│       │   ├── useGroupData.ts    # Данные группы + real-time SSE без перезагрузок
│       │   ├── useGroupPresence.ts# Онлайн-присутствие участников (heartbeat + SSE)
│       │   ├── useAirAlert.ts     # Воздушные тревоги по областям/городам
│       │   └── useTimezone.ts, useTheme.ts, useClassNotifications.ts
│       ├── pages/                 # LandingPage, AuthPage, WorkspacesPage, JoinInvitePage, GroupWorkspacePage, DemoWorkspacePage
│       └── components/            # WorkspaceShell, Sidebar, TopNavbar, DashboardOverview, AnnouncementsView,
│                                  # WeeklyScheduleGrid, LinksDirectory, NotesView, AddEditNoteModal,
│                                  # TeachersView, MarketplaceView, ProfileView, SettingsView и др.
└── server/                        # Бэкенд: Fastify 5 + TypeScript + PostgreSQL 16 (pg) + Zod
    ├── migrations/                # Нумерованные SQL-миграции (001_*.sql, 002_*.sql, ...)
    ├── tests/server.test.ts       # Unit-тесты (Vitest)
    └── src/
        ├── index.ts               # Fastify app (bodyLimit 12MB, octet-stream, rate-limit, graceful SSE shutdown)
        ├── config.ts              # Загрузка env-конфигурации
        ├── db.ts                  # Pool + query() + withTx() + withGroupTx() (для RLS)
        ├── sse.ts                 # realtimeHub (подписчики SSE, рассылка по группам, closeAll)
        ├── uploads.ts             # Безопасное сохранение аватаров и любых файлов вложения
        ├── alerts.ts              # Поллинг тревог (область + город/район)
        ├── defaults.ts            # Дефолтные настройки группы, звонки и модули
        ├── auth/                  # session.ts, crypto.ts, rbac.ts (member < moderator < owner)
        └── routes/                # auth, groups, schedule, notes, teachers, marketplace, announcements, realtime, demo
```

---

## 4. База данных PostgreSQL 16 и Row-Level Security (RLS)

- **База данных:** `unihub_v2`
- **Runtime-роль приложения:** `unihub_v2_app` (флаг `NOBYPASSRLS`)
- **Изоляция арендаторов (tenant isolation):**
  На всех таблицах с данными групп (`schedule_items`, `notes`, `contacts`, `teachers`, `teacher_votes`, `teacher_comments`, `marketplace_items`, `announcements`, `file_uploads`) включён `ENABLE ROW LEVEL SECURITY` и `FORCE ROW LEVEL SECURITY` с политикой:
  ```sql
  group_id = NULLIF(current_setting('app.current_group_id', true), '')::uuid
  ```
- **Обязательное правило при написании SQL в бэкенде:**
  Любые запросы к tenant-таблицам выполняйте **только** через `withGroupTx(groupId, async (client) => ...)`, который выставляет `SET LOCAL app.current_group_id` внутри транзакции.
- **Обязательное правило при создании новых таблиц/миграций:**
  1. Добавляйте новый файл `server/migrations/00X_описание.sql` (уже применённые миграции не редактируйте!).
  2. Для любой новой таблицы с `group_id` обязательно включайте `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`, политику `tenant_isolation` и `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO unihub_v2_app;`.
  3. Миграции применяются от суперпользователя `postgres` (поскольку runtime-пользователь `unihub_v2_app` не имеет прав DDL). При пуше в `main` GitHub Actions делает это автоматически.

---

## 5. Real-Time обновления (SSE)

Синхронизация интерфейса для всех участников группы без перезагрузки страницы работает через `EventSource` на `/api/groups/:groupId/events` и `realtimeHub.broadcast(groupId, eventName, payload)`.
Поддерживаемые события:
- `init` — стартовый снимок `presence` и `alerts`
- `presence` — список онлайн-участников
- `schedule`, `notes`, `teachers`, `marketplace`, `announcements` — мгновенное обновление данных разделов
- `settings` — обновление настроек/модулей/кода приглашения
- `members_changed` — смена ролей, вход/выход, обновление списка участников без сброса активной вкладки (`syncMembersAndRoleQuiet`)
- `group_deleted` — мгновенный редирект участников при удалении группы

При добавлении нового модуля или изменении данных группы всегда добавляйте вызов `realtimeHub.broadcast(...)` на сервере и обработчик в `client/src/hooks/useGroupData.ts`. При этом не вызывайте `loadAll()` после обычных мутаций, чтобы не сбрасывать `activeTab` у пользователя.

---

## 6. Как разрабатывать, проверять и пушить обновления

### Шаг 1. Проверка локально перед коммитом
Всегда запускайте проверки до `git push`:

```bash
# Бэкенд: сборка TypeScript и тесты Vitest
cd server
npm run build
npm test

# Фронтенд: проверка типов TypeScript и сборка Vite
cd ../client
npx tsc --noEmit
npm run build
```

### Шаг 2. Пуш в GitHub (автоматический деплой)
После прохождения локальных проверок просто закоммитьте и отправьте изменения в ветку `main`:

```bash
git add -A
git commit -m "Краткое описание изменений"
git push origin main
```

### Что сделает GitHub Actions (`.github/workflows/deploy.yml`)
При каждом `push` в `main` (или при ручном запуске **Run workflow** во вкладке *Actions* на GitHub):
1. **Job `ci` (`Build & Test`)**:
   - ставит зависимости через `npm ci`
   - собирает и тестирует `server` (`npm run build && npm test`)
   - проверяет типы и собирает `client` (`npx tsc --noEmit && npm run build`)
   - упаковывает артефакты `client-dist.tar.gz` и `server-release.tar.gz`
2. **Job `deploy` (`Deploy to beta.nofuture.me`)** (запускается только после успешного `ci` и не запускается для PR):
   - подключается к `75.119.157.81` с проверкой `VPS_KNOWN_HOSTS`
   - атомарно обновляет `/var/www/unihub-v2/client/dist` (`chmod -R a+rX`, `chmod 755`)
   - обновляет `server/dist` и `server/migrations`
   - при изменении `package-lock.json` автоматически запускает `npm ci --omit=dev`
   - применяет ещё не выполненные файлы `server/migrations/*.sql` в `unihub_v2` через `sudo -u postgres psql` и фиксирует их в таблице `schema_migrations`
   - перезапускает `sudo systemctl restart unihub-v2-api`
   - ждёт успешного ответа `http://127.0.0.1:5050/api/health` и проверяет, что оба сервиса (`unihub-v2-api` и продовый `unihub-api`) активны

> Важно: настроена группа `concurrency: deploy-beta-nofuture` (`cancel-in-progress: false`) — параллельные пуши выстраиваются в очередь и не обрывают активный деплой на полпути.

### Необходимые GitHub Secrets (уже настроены в репозитории)
- `VPS_HOST` — IP сервера (`75.119.157.81`)
- `VPS_USER` — SSH-пользователь (`ubuntu`)
- `VPS_SSH_KEY` — выделенный приватный Ed25519-ключ для GitHub Actions (публичный ключ прописан в `~/.ssh/authorized_keys` с комментарием `github-actions-unihub-v2`)
- `VPS_KNOWN_HOSTS` — закреплённый публичный ключ хоста для защиты от MITM

---

## 7. Полезные команды для диагностики на VPS

Если деплой упал или нужно проверить логи сервиса на сервере:

```bash
# Статус сервиса и последние логи
systemctl status unihub-v2-api
journalctl -u unihub-v2-api -n 100 --no-pager

# Проверка healthcheck локально на VPS и снаружи
curl -fsS http://127.0.0.1:5050/api/health
curl -I https://beta.nofuture.me/

# Проверка состояния применённых миграций
sudo -u postgres psql -d unihub_v2 -c "SELECT * FROM schema_migrations ORDER BY applied_at;"

# Убедиться, что основной сайт тоже в порядке
systemctl is-active unihub-api
curl -I https://nofuture.me/
```

**Примечание для агентов на Windows (PowerShell 5.1):**
- При передаче многострочных bash-скриптов по `ssh` с Windows всегда прогоняйте stdin через `tr -d '\r' | bash -s`, иначе `\r` сломает имена файлов и systemd-юнитов.
- В PowerShell 5.1 нет операторов `&&` и `||` — используйте `;` и проверяйте `$LASTEXITCODE`.

# CRISPLY — Telegram-бот с Mini App

> Специальный кофе + хрустящее печенье · Москва · **WE ARE CRISPLY**

Полноценная система для кофейни: Telegram-бот, личный кабинет гостя (Telegram Mini App), панель баристы и программа лояльности с live-трекером приготовления.

---

## Архитектура

```
Telegram Bot API
       │
       ▼
Vercel Serverless (Next.js App Router)
  ├─ /api/bot          — webhook бота
  ├─ /api/qr/*         — генерация и верификация QR-токенов
  ├─ /api/orders/*     — заказы и смена статуса
  ├─ /api/drops/*      — дропы
  ├─ /api/user/*       — данные гостя
  ├─ /api/admin/*      — защищённые API баристы
  ├─ /                 — Mini App (React, Telegram WebApp SDK)
  └─ /admin            — панель баристы
       │
       ▼
Supabase (Postgres + Realtime + RLS)
  ├─ users, tiers, drops, orders
  ├─ crumb_transactions, qr_tokens
  └─ flavor_votes, flavor_vote_counts
```

**Поток данных при смене статуса заказа:**
1. Бариста нажимает кнопку в `/admin` или `/api/orders/[id]/status`
2. Supabase обновляет строку → Realtime-событие летит в Mini App гостя → UI обновляется мгновенно
3. Сервер шлёт пуш-сообщение в Telegram через Bot API

---

## Быстрый старт (локальная разработка)

### 1. Создать бота у @BotFather

1. Открой Telegram, найди `@BotFather`
2. `/newbot` → введи имя и username (например, `CrispBot`)
3. Сохрани `TELEGRAM_BOT_TOKEN`
4. `/setmenubutton` → выбери бота → **Web App** → URL: `http://localhost:3000` → название `Личный кабинет`
5. `/setdomain` → выбери бота → `localhost` (для тестирования)

### 2. Создать проект Supabase

1. [supabase.com](https://supabase.com) → New project
2. **Settings → API** → скопируй:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY`

3. **SQL Editor** → выполни миграцию:
   ```sql
   -- Вставь содержимое файла supabase/migrations/001_initial.sql
   ```

4. Для тестовых данных выполни `supabase/seed.sql`

5. **Database → Replication** → включи таблицу `orders` для Realtime

### 3. Настроить переменные окружения

```bash
cp .env.example apps/web/.env.local
```

Заполни все значения в `apps/web/.env.local`:

| Переменная | Описание |
|---|---|
| `TELEGRAM_BOT_TOKEN` | Токен от @BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | Любая случайная строка (≥16 символов) |
| `NEXT_PUBLIC_SUPABASE_URL` | URL твоего Supabase-проекта |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Публичный anon-ключ Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role ключ (только на сервере!) |
| `NEXT_PUBLIC_APP_URL` | URL деплоя (в dev: `http://localhost:3000`) |
| `ADMIN_PASSWORD` | Пароль входа в `/admin` |
| `QR_TOKEN_SECRET` | Секрет для HMAC-подписи QR (≥32 символа) |

### 4. Установить зависимости и запустить

```bash
npm install
npm run dev
```

Mini App: http://localhost:3000
Панель баристы: http://localhost:3000/admin

---

## Деплой на Vercel

### 1. Подготовить репозиторий

```bash
git init
git add .
git commit -m "feat: initial Crisply setup"
# Создай репо на GitHub и сделай push
git remote add origin https://github.com/username/crisply-telegram-bot.git
git push -u origin main
```

### 2. Подключить к Vercel

1. [vercel.com](https://vercel.com) → New Project → Import репо
2. **Root Directory** → `apps/web`
3. **Framework Preset** → Next.js
4. **Environment Variables** → добавь все переменные из `.env.example`
5. Deploy

### 3. Установить webhook бота

После деплоя выполни в браузере или curl:

```bash
curl "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
  -d "url=https://your-project.vercel.app/api/bot" \
  -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>" \
  -d "allowed_updates=[\"message\",\"callback_query\"]"
```

Проверь:
```bash
curl "https://api.telegram.org/bot<TOKEN>/getWebhookInfo"
```

### 4. Настроить Mini App в BotFather

```
/newapp  (или редактируй существующую)
→ выбери бота
→ Web App URL: https://your-project.vercel.app
→ Название: Личный кабинет CRISPLY
```

Для кнопки меню:
```
/setmenubutton → <бот> → Web App → https://your-project.vercel.app → 🍪 Личный кабинет
```

---

## Схема базы данных

```
users               — гости (telegram_id, баланс крошек, уровень лестницы)
tiers               — престижные достижения (first_crust, final_batch, ...)
drops               — лимитированные партии с таймером и счётчиком
orders              — заказы с номером партии и статусом par-bake
crumb_transactions  — история начислений/списаний крошек
qr_tokens           — одноразовые токены (TTL 5 минут, HMAC-подпись)
flavor_votes        — голоса за вкус следующего дропа
flavor_vote_counts  — агрегированные счётчики голосов (обновляются триггером)
```

### RLS (Row Level Security)

- Публичное чтение: только активные дропы и счётчики голосов
- Все остальные операции — через service_role key на сервере (API-роуты Next.js)
- Telegram-авторизация: HMAC-верификация `initData` по `BOT_TOKEN` (не Supabase Auth)

---

## Функциональность

### Telegram-бот
- `/start` — приветствие, регистрация, кнопка открытия Mini App
- `/drops` — активные дропы с таймером и кнопкой «Заказать в ЛК»
- `/vote` — голосование за вкус следующего дропа (inline-кнопки)
- Пуш-уведомления о смене статуса заказа (брендовые тексты)

### Личный кабинет (Mini App)
| Экран | Описание |
|---|---|
| **Главная** | Баланс крошек, уровень грайнд-лестницы, активный дроп с таймером |
| **QR-код** | Подписанный токен (HMAC) с TTL 5 мин, кольцевой таймер обновления |
| **Статус** | Live par-bake трекер через Supabase Realtime + цифровой сертификат партии |
| **Крошки** | Грайнд-лестница, достижения-тиры, история транзакций |

### Панель баристы (/admin)
- Вход по паролю (env-переменная)
- Скан QR-кода гостя (камера браузера + ручной ввод)
- Просмотр данных гостя: имя, баланс, тиры, активный заказ
- Смена статуса заказа → Realtime в Mini App + пуш в Telegram
- Начисление крошек вручную
- Создание и активация/деактивация дропов

### Программа лояльности
- **Крошки** — +50 за покупку, +30 за реферала (обоим)
- **Грайнд-лестница**: Тесто (0) → В печи (100) → Корочка (300) → CRISPY (700+)
- **Тиры**: Первая сотня (первые 100 регистраций), Первая корочка (первые 10 в партии), Финал партии (последний номер)

---

## Структура проекта

```
crisply-telegram_bot/
├── .env.example                    # Шаблон переменных окружения
├── .gitignore
├── package.json                    # Корневой (npm workspaces)
├── README.md
├── supabase/
│   ├── migrations/
│   │   └── 001_initial.sql        # Все таблицы, функции, RLS, индексы
│   └── seed.sql                   # Тестовые данные
└── apps/web/                      # Next.js приложение
    ├── app/
    │   ├── layout.tsx             # Root layout (Telegram WebApp SDK)
    │   ├── page.tsx               # Mini App (главная страница)
    │   ├── globals.css            # Стили (брендовая палитра)
    │   ├── admin/
    │   │   ├── layout.tsx
    │   │   └── page.tsx           # Панель баристы
    │   └── api/
    │       ├── bot/route.ts       # Telegram webhook
    │       ├── qr/generate/       # Выпуск QR-токена
    │       ├── qr/scan/           # Верификация QR (бариста)
    │       ├── orders/route.ts    # Создание заказа
    │       ├── orders/[id]/status/# Смена статуса → Realtime + пуш
    │       ├── drops/route.ts     # Публичный список дропов
    │       ├── drops/[id]/        # Активация/обновление дропа
    │       ├── user/route.ts      # Данные текущего гостя
    │       ├── user/crumbs/       # История крошек
    │       └── admin/             # Защищённые API баристы
    ├── components/
    │   ├── mini-app/
    │   │   ├── HomeScreen.tsx     # Главный экран ЛК
    │   │   ├── QRScreen.tsx       # QR с таймером
    │   │   ├── StatusTracker.tsx  # Par-bake трекер + сертификат
    │   │   └── LoyaltyScreen.tsx  # Лестница, тиры, история
    │   └── admin/
    │       ├── QRScanner.tsx      # Сканер + карточка гостя
    │       └── DropsManager.tsx   # Управление дропами
    ├── lib/
    │   ├── supabase.ts            # Два клиента (anon + service_role)
    │   ├── telegram.ts            # Верификация initData, sendMessage
    │   ├── qr.ts                  # HMAC-токены, TTL, одноразовость
    │   └── bot/handlers.ts        # Обработчики команд бота
    └── types/index.ts             # Общие TypeScript-типы + константы
```

---

## Безопасность

- **initData** верифицируется на сервере через HMAC-SHA256 (`WebAppData` + `BOT_TOKEN`)
- **QR-токены** подписаны HMAC, одноразовые, TTL 5 минут
- **Service role key** никогда не попадает в браузер (`NEXT_PUBLIC_*` только anon-ключ)
- **RLS** блокирует прямые запросы к БД от анонимных клиентов
- **Webhook** защищён `X-Telegram-Bot-Api-Secret-Token`
- Все секреты — только в переменных окружения, не в коде

---

## Лицензия

MIT — делай что хочешь, но WE ARE CRISPLY 🍪

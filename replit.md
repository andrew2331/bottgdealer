# BenzGiftbot

Telegram P2P-гарант бот (@BenzGiftbot) для безопасных сделок с NFT, подарками и товарами. Покупатель и продавец проводят сделку через бота, средства и товары передаются через менеджера @BenzGifts_Support.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — запустить API сервер (порт 8080)
- `pnpm run typecheck` — полная проверка типов
- `pnpm run build` — typecheck + сборка всех пакетов
- `pnpm --filter @workspace/db run push` — применить изменения схемы БД (только dev)
- Required env: `DATABASE_URL` — строка подключения к PostgreSQL
- Required secret: `TELEGRAM_BOT_TOKEN` — токен бота от @BotFather

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- Bot: Telegraf 4.16
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/api-server/src/bot/index.ts` — главный файл бота, все хендлеры
- `artifacts/api-server/src/bot/deals.ts` — логика сделок (создание, статусы, ссылки)
- `artifacts/api-server/src/bot/users.ts` — пользователи, балансы, реквизиты
- `artifacts/api-server/src/bot/i18n.ts` — переводы (ru/en)
- `artifacts/api-server/src/bot/welcome.mov` — видео-приветствие
- `lib/db/src/schema/users.ts` — таблицы users, referrals
- `lib/db/src/schema/deals.ts` — таблица deals
- `lib/db/src/schema/sessions.ts` — таблица bot_sessions (PostgreSQL-сессии бота)

## Architecture decisions

- Сессии бота хранятся в PostgreSQL (таблица `bot_sessions`) для персистентности при перезапусках
- Видео приветствия кешируется по `file_id` после первой отправки — экономит трафик
- Все ссылки для приглашения используют `@BenzGiftbot` (без 's')
- Keep-alive HTTPS пинг каждые 5 минут на `/api/healthz` через `REPLIT_DOMAINS`
- Логи сделок отправляются в группу BenzTeam (BENZTEAM_CHAT_ID = -1003630228555)

## Product

- Пользователь нажимает /start → видео-меню с кнопками
- Создание сделки: выбор роли (покупатель/продавец), метод оплаты (карта/Stars/крипта), сумма, описание
- Ссылка-приглашение для партнёра: `https://t.me/BenzGiftbot?start=deal_XXXXX`
- Реферальная программа: `https://t.me/BenzGiftbot?start=ref_XXXXX` — 50% комиссии
- Статусы сделки: pending → paid → transferred → completed (или disputed/cancelled)
- Реквизиты: TON, банковская карта, @username (Stars), USDT
- Баланс в TON/USDT/RUB/UAH/BYN, вывод от 2 завершённых сделок
- Язык: русский / English
- Спор: открывается на любом этапе, уведомляет обе стороны

## User preferences

- Бот username: @BenzGiftbot (БЕЗ буквы 's' в конце)
- Все invite/referral ссылки используют `BenzGiftbot` (не `BenzGiftsBot`)

## Gotchas

- После изменения схемы БД обязательно `pnpm --filter @workspace/db run push`
- Команда /goy для пополнения баланса работает только в личке или в BENZTEAM_CHAT_ID
- Команда /setlogs должна вызываться внутри нужной темы в группе
- welcome.mov весит ~12 МБ, после первой отправки кешируется по file_id

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

import { Telegraf, Markup, session } from "telegraf";
import type { Context } from "telegraf";
import { message } from "telegraf/filters";
import { createReadStream } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { logger } from "../lib/logger";
import {
  createDeal, getDealByCode, getDealsByUser, joinDeal,
  markPaymentDone, markSellerTransferred, markBuyerConfirmed,
  cancelDeal, disputeDeal, saveReview, formatDeal,
  dealInviteLink, currencyLabel,
} from "./deals";
import {
  getOrCreateUser, getUserByTelegramId, getUserByUsername,
  setLanguage, getReferralCount, addBalance, subtractBalance,
  setDealsCount, setWallet,
} from "./users";
import { tr, type Lang } from "./i18n";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

const VIDEO_PATH = join(dirname(fileURLToPath(import.meta.url)), "welcome.mov");
const BENZTEAM_CHAT_ID = -1003630228555;

interface SessionData {
  step?: string;
  dealRole?: "buyer" | "seller";
  dealPayment?: "card" | "stars" | "crypto";
  dealAmount?: string;
  disputeCode?: string;
  goyCurrency?: string;
  withdrawCurrency?: string;
  lastBotMsgId?: number;
}

interface BotContext extends Context {
  session: SessionData;
}

const pgSessionStore = {
  async get(key: string): Promise<SessionData> {
    try {
      const rows = await db.execute(sql`SELECT data FROM bot_sessions WHERE key = ${key}`);
      const row = (rows as unknown as { rows: Array<{ data: SessionData }> }).rows[0];
      return row?.data ?? {};
    } catch { return {}; }
  },
  async set(key: string, val: SessionData): Promise<void> {
    try {
      await db.execute(sql`
        INSERT INTO bot_sessions(key, data, updated_at)
        VALUES (${key}, ${JSON.stringify(val)}::jsonb, now())
        ON CONFLICT(key) DO UPDATE SET data = ${JSON.stringify(val)}::jsonb, updated_at = now()
      `);
    } catch { /* ignore */ }
  },
  async delete(key: string): Promise<void> {
    try {
      await db.execute(sql`DELETE FROM bot_sessions WHERE key = ${key}`);
    } catch { /* ignore */ }
  },
};

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");

export const bot = new Telegraf<BotContext>(token);
bot.use(session({ store: pgSessionStore, defaultSession: (): SessionData => ({}) }));

bot.catch((err, ctx) => {
  logger.error({ err, update: ctx.update }, "Bot handler error");
  ctx.reply("⚠️ Произошла ошибка. Попробуйте /start").catch(() => {});
});

let VIDEO_FILE_ID: string | null = null;

async function sendWelcomeVideo(
  ctx: BotContext,
  caption: string,
  extra: object,
): Promise<{ message_id: number }> {
  const opts = { caption, parse_mode: "HTML" as const, ...extra };
  if (VIDEO_FILE_ID) {
    return ctx.replyWithVideo(VIDEO_FILE_ID, opts);
  }
  const msg = await ctx.replyWithVideo({ source: createReadStream(VIDEO_PATH) }, opts);
  VIDEO_FILE_ID = (msg as unknown as { video: { file_id: string } }).video?.file_id ?? null;
  return msg;
}

async function editCb(ctx: BotContext, text: string, extra: object = {}): Promise<void> {
  if (ctx.callbackQuery?.message) {
    const msg = ctx.callbackQuery.message;
    const opts = { parse_mode: "HTML" as const, ...extra };
    try {
      if ("caption" in msg) {
        await ctx.editMessageCaption(text, opts);
      } else {
        await ctx.editMessageText(text, opts);
      }
      ctx.session.lastBotMsgId = msg.message_id;
      return;
    } catch { /* fall through */ }
  }
  await deleteTracked(ctx);
  const newMsg = await ctx.reply(text, { parse_mode: "HTML", ...extra });
  ctx.session.lastBotMsgId = newMsg.message_id;
}

async function editTracked(ctx: BotContext, text: string, extra: object = {}): Promise<void> {
  const chatId = ctx.chat?.id;
  const msgId = ctx.session.lastBotMsgId;
  const opts = { parse_mode: "HTML" as const, ...extra };
  if (chatId && msgId) {
    try {
      await ctx.telegram.editMessageCaption(chatId, msgId, undefined, text, opts);
      return;
    } catch { /* not a media message */ }
    try {
      await ctx.telegram.editMessageText(chatId, msgId, undefined, text, opts);
      return;
    } catch { /* can't edit */ }
    ctx.session.lastBotMsgId = undefined;
  }
  const newMsg = await ctx.reply(text, { parse_mode: "HTML", ...extra });
  ctx.session.lastBotMsgId = newMsg.message_id;
}

async function deleteTracked(ctx: BotContext): Promise<void> {
  if (ctx.session.lastBotMsgId && ctx.chat?.id) {
    await ctx.telegram.deleteMessage(ctx.chat.id, ctx.session.lastBotMsgId).catch(() => {});
    ctx.session.lastBotMsgId = undefined;
  }
}

async function showMainMenu(ctx: BotContext, lang: Lang): Promise<void> {
  const prevMsgId = ctx.session.lastBotMsgId;
  ctx.session = { lastBotMsgId: prevMsgId };

  const l = tr(lang);
  const text = l.welcome(ctx.from?.first_name ?? "");
  const kb = mainInline(lang);
  const opts = { parse_mode: "HTML" as const, ...kb };

  if (ctx.callbackQuery?.message) {
    const msg = ctx.callbackQuery.message;
    try {
      if ("caption" in msg) {
        await ctx.editMessageCaption(text, opts);
      } else {
        await ctx.editMessageText(text, opts);
      }
      ctx.session.lastBotMsgId = msg.message_id;
      return;
    } catch { /* fall through */ }
  }

  if (prevMsgId && ctx.chat?.id) {
    try {
      await ctx.telegram.editMessageCaption(ctx.chat.id, prevMsgId, undefined, text, opts);
      return;
    } catch { /* not a media msg */ }
    try {
      await ctx.telegram.editMessageText(ctx.chat.id, prevMsgId, undefined, text, opts);
      return;
    } catch { /* can't edit */ }
    await ctx.telegram.deleteMessage(ctx.chat.id, prevMsgId).catch(() => {});
    ctx.session.lastBotMsgId = undefined;
  }

  const msg = await sendWelcomeVideo(ctx, text, kb);
  ctx.session.lastBotMsgId = msg.message_id;
}

async function getLang(telegramId: string): Promise<Lang> {
  const u = await getUserByTelegramId(telegramId);
  return (u?.language as Lang) ?? "ru";
}

function mainInline(lang: Lang) {
  const l = tr(lang);
  return Markup.inlineKeyboard([
    [Markup.button.callback(l.btnRequisites, "menu:requisites"), Markup.button.callback(l.btnBalance, "menu:balance")],
    [Markup.button.callback(l.btnNewDeal,    "menu:newdeal"),    Markup.button.callback(l.btnJoinDeal, "deal:join")],
    [Markup.button.callback(l.btnMyDeals,    "menu:mydeals"),    Markup.button.callback(l.btnReferrals, "menu:referrals")],
    [Markup.button.callback(l.btnLang,       "menu:lang"),       Markup.button.url(l.btnSupport, "https://t.me/BenzGifts_Support")],
  ]);
}

function backMenuBtn(lang: Lang) {
  return Markup.button.callback(tr(lang).btnBackMenu, "menu:back");
}

async function notify(ctx: BotContext, userId: string, text: string, extra?: object): Promise<void> {
  try {
    await ctx.telegram.sendMessage(userId, text, { parse_mode: "HTML", ...(extra ?? {}) });
  } catch {
    logger.warn({ userId }, "Could not notify user");
  }
}

function fmt(n: string | null | undefined): string {
  const v = parseFloat(String(n ?? "0"));
  return isNaN(v) ? "0.00" : v.toFixed(2);
}

function nowUtc(): string {
  return new Date().toLocaleString("ru-RU", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " UTC";
}

const LOGS_CFG_KEY = "config:logs_thread_id";

async function getLogsThreadId(): Promise<number | null> {
  try {
    const rows = await db.execute(sql`SELECT data FROM bot_sessions WHERE key = ${LOGS_CFG_KEY}`);
    const row = (rows as unknown as { rows: Array<{ data: { threadId: number } }> }).rows[0];
    return row?.data?.threadId ?? null;
  } catch { return null; }
}

async function setLogsThreadId(threadId: number): Promise<void> {
  await db.execute(sql`
    INSERT INTO bot_sessions(key, data, updated_at)
    VALUES (${LOGS_CFG_KEY}, ${JSON.stringify({ threadId })}::jsonb, now())
    ON CONFLICT(key) DO UPDATE SET data = ${JSON.stringify({ threadId })}::jsonb, updated_at = now()
  `);
}

async function sendLog(ctx: BotContext, text: string): Promise<void> {
  try {
    const threadId = await getLogsThreadId();
    await ctx.telegram.sendMessage(String(BENZTEAM_CHAT_ID), text, {
      parse_mode: "HTML",
      ...(threadId ? { message_thread_id: threadId } : {}),
    });
  } catch (err) {
    logger.warn({ err }, "Failed to send log to BenzTeam");
  }
}

function logDealCreated(deal: { dealCode: string; creatorRole: string; amount: string; description?: string | null; currency?: string | null }, username: string | null | undefined, cur: string): string {
  const role = deal.creatorRole === "buyer" ? "Покупатель 💸" : "Продавец 🎁";
  const creator = username ? `@${username}` : "—";
  return (
    `<b>📋 НОВАЯ СДЕЛКА</b>\n` +
    `━━━━━━━━━━━━━━━━\n` +
    `🔑 <code>${deal.dealCode}</code>\n` +
    `🛒 Роль: <b>${role}</b>\n` +
    `💰 Сумма: <b>${deal.amount} ${cur}</b>\n` +
    `✍️ Товар: ${deal.description ?? "—"}\n` +
    `👤 Создатель: ${creator}\n` +
    `━━━━━━━━━━━━━━━━\n` +
    `<i>📅 ${nowUtc()}</i>`
  );
}

function logDealPaid(deal: { dealCode: string; amount: string; paymentMethod?: string | null }, buyerUsername: string | null | undefined, sellerUsername: string | null | undefined, cur: string): string {
  return (
    `<b>💸 ОПЛАТА ПОДТВЕРЖДЕНА</b>\n` +
    `━━━━━━━━━━━━━━━━\n` +
    `🔑 <code>${deal.dealCode}</code>\n` +
    `💰 Сумма: <b>${deal.amount} ${cur}</b>\n` +
    `👤 Покупатель: ${buyerUsername ? `@${buyerUsername}` : "—"}\n` +
    `👤 Продавец: ${sellerUsername ? `@${sellerUsername}` : "—"}\n` +
    `━━━━━━━━━━━━━━━━\n` +
    `<i>📅 ${nowUtc()}</i>`
  );
}

function logDealTransferred(deal: { dealCode: string; amount: string; description?: string | null }, sellerUsername: string | null | undefined, buyerUsername: string | null | undefined, cur: string): string {
  const link = deal.description?.startsWith("http") ? `\n🔗 Ссылка: ${deal.description}` : "";
  return (
    `<b>📦 ТОВАР ПЕРЕДАН МЕНЕДЖЕРУ</b>\n` +
    `━━━━━━━━━━━━━━━━\n` +
    `🔑 <code>${deal.dealCode}</code>\n` +
    `💰 Сумма: <b>${deal.amount} ${cur}</b>\n` +
    `✍️ Товар: ${deal.description ?? "—"}${link}\n` +
    `👤 Продавец: ${sellerUsername ? `@${sellerUsername}` : "—"}\n` +
    `👤 Покупатель: ${buyerUsername ? `@${buyerUsername}` : "—"}\n` +
    `━━━━━━━━━━━━━━━━\n` +
    `<i>📅 ${nowUtc()}</i>`
  );
}

async function removeReplyKeyboard(ctx: BotContext): Promise<void> {
  try {
    const m = await ctx.telegram.sendMessage(ctx.chat!.id, "\u200B", {
      reply_markup: { remove_keyboard: true },
    });
    ctx.telegram.deleteMessage(ctx.chat!.id, m.message_id).catch(() => {});
  } catch { /* ignore */ }
}

// ─── /start ───────────────────────────────────────────────────────────────────
bot.start(async (ctx) => {
  const from = ctx.from!;
  const payload = ctx.startPayload ?? "";

  await removeReplyKeyboard(ctx);

  if (ctx.session.lastBotMsgId) {
    await ctx.telegram.deleteMessage(ctx.chat.id, ctx.session.lastBotMsgId).catch(() => {});
  }
  ctx.session = {};

  if (payload.startsWith("deal_")) {
    const rawCode = payload.slice(5);
    const user = await getOrCreateUser(String(from.id), from.username, from.first_name);
    const lang = (user.language as Lang) ?? "ru";
    const l = tr(lang);
    const deal = await getDealByCode(rawCode);
    if (!deal) return ctx.reply(l.joinNotFound, { parse_mode: "HTML" });
    if (deal.creatorId === String(from.id)) return ctx.reply(l.joinOwnDeal, { parse_mode: "HTML" });
    if (deal.status !== "pending" || deal.partnerId) return ctx.reply(l.joinUnavailable, { parse_mode: "HTML" });

    const updated = await joinDeal(rawCode, String(from.id), from.username ?? null);
    if (!updated) return ctx.reply(l.joinUnavailable, { parse_mode: "HTML" });

    const partnerName = from.username ? "@" + from.username : from.first_name;
    const partnerRole = updated.creatorRole === "buyer" ? l.roleSeller : l.roleBuyer;
    const cur = currencyLabel(updated.paymentMethod ?? "card");

    if (updated.creatorRole === "buyer") {
      await notify(ctx, updated.creatorId,
        l.partnerJoined(partnerName, updated.dealCode, partnerRole, updated.amount, cur, updated.description ?? "—"),
        {
          reply_markup: Markup.inlineKeyboard([
            [Markup.button.callback(l.btnPay(updated.amount, cur), `deal:pay:${updated.dealCode}`)],
            [Markup.button.callback(l.btnCancelDeal, `deal:cancel:${updated.dealCode}`)],
          ]).reply_markup,
        },
      );
      await ctx.reply(
        l.youJoinedAsSeller(updated.dealCode, updated.amount, cur, updated.description ?? "—"),
        { parse_mode: "HTML" },
      );
    } else {
      await notify(ctx, updated.creatorId,
        l.partnerJoinedSeller(partnerName, updated.dealCode, updated.amount, cur, updated.description ?? "—"),
      );
      await ctx.reply(
        l.youJoinedAsBuyer(updated.dealCode, updated.amount, cur, updated.description ?? "—"),
        {
          parse_mode: "HTML",
          reply_markup: Markup.inlineKeyboard([
            [Markup.button.callback(l.btnPay(updated.amount, cur), `deal:pay:${updated.dealCode}`)],
            [Markup.button.callback(l.btnCancelDeal, `deal:cancel:${updated.dealCode}`)],
          ]).reply_markup,
        },
      );
    }
    await showMainMenu(ctx, lang);
    return;
  }

  const refCode = payload.startsWith("ref_") ? payload.slice(4) : undefined;
  const user = await getOrCreateUser(String(from.id), from.username, from.first_name, refCode);
  const lang = (user.language as Lang) ?? "ru";
  await showMainMenu(ctx, lang);
});

// ─── Menu: back ───────────────────────────────────────────────────────────────
bot.action("menu:back", async (ctx) => {
  await ctx.answerCbQuery();
  const lang = await getLang(String(ctx.from!.id));
  await showMainMenu(ctx, lang);
});

// ─── Menu: Requisites ─────────────────────────────────────────────────────────
bot.action("menu:requisites", async (ctx) => {
  await ctx.answerCbQuery();
  const userId = String(ctx.from!.id);
  const lang = await getLang(userId);
  const l = tr(lang);
  const user = await getUserByTelegramId(userId);
  await editCb(ctx,
    l.requisitesTitle(user?.tonWallet, user?.cardNumber, user?.tgUsernameReq, user?.usdtWallet),
    Markup.inlineKeyboard([
      [Markup.button.callback(l.btnBindTon,  "req:ton"),  Markup.button.callback(l.btnBindCard, "req:card")],
      [Markup.button.callback(l.btnBindTg,   "req:tg"),   Markup.button.callback(l.btnBindUsdt, "req:usdt")],
      [backMenuBtn(lang)],
    ]),
  );
});

bot.action(/^req:(ton|card|tg|usdt)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const type = ctx.match[1] as "ton" | "card" | "tg" | "usdt";
  const lang = await getLang(String(ctx.from!.id));
  const l = tr(lang);
  ctx.session = { ...ctx.session, step: `req_${type}` };
  const prompt = { ton: l.reqAskTon, card: l.reqAskCard, tg: l.reqAskTg, usdt: l.reqAskUsdt }[type];
  await editCb(ctx, prompt,
    Markup.inlineKeyboard([
      [Markup.button.callback(l.btnBack, "menu:requisites")],
      [backMenuBtn(lang)],
    ]),
  );
});

// ─── Menu: Balance ────────────────────────────────────────────────────────────
bot.action("menu:balance", async (ctx) => {
  await ctx.answerCbQuery();
  const userId = String(ctx.from!.id);
  const lang = await getLang(userId);
  const l = tr(lang);
  const user = await getUserByTelegramId(userId);
  await editCb(ctx,
    l.balanceTitle(
      fmt(user?.tonBalance), fmt(user?.usdtBalance), fmt(user?.rubBalance),
      fmt(user?.uahBalance), fmt(user?.bynBalance), fmt(user?.balance), user?.dealsCount ?? 0,
    ),
    Markup.inlineKeyboard([
      [Markup.button.callback(l.btnWithdraw, "withdraw:start")],
      [backMenuBtn(lang)],
    ]),
  );
});

// ── Withdraw flow ─────────────────────────────────────────────────────────────
bot.action("withdraw:start", async (ctx) => {
  await ctx.answerCbQuery();
  const userId = String(ctx.from!.id);
  const lang = await getLang(userId);
  const l = tr(lang);
  const user = await getUserByTelegramId(userId);

  if ((user?.dealsCount ?? 0) < 2) {
    await editCb(ctx, l.withdrawMinDeals, Markup.inlineKeyboard([[backMenuBtn(lang)]]));
    return;
  }

  await editCb(ctx, l.withdrawSelectCurrency,
    Markup.inlineKeyboard([
      [Markup.button.callback("🪙 TON",  "withdraw:cur:TON"),  Markup.button.callback("💵 USDT", "withdraw:cur:USDT")],
      [Markup.button.callback("🇷🇺 RUB",  "withdraw:cur:RUB"),  Markup.button.callback("🇺🇦 UAH",  "withdraw:cur:UAH")],
      [Markup.button.callback("🇧🇾 BYN",  "withdraw:cur:BYN")],
      [backMenuBtn(lang)],
    ]),
  );
});

bot.action(/^withdraw:cur:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const currency = ctx.match[1];
  const lang = await getLang(String(ctx.from!.id));
  const l = tr(lang);
  ctx.session = { ...ctx.session, step: "withdraw_amount", withdrawCurrency: currency };
  await editCb(ctx, l.withdrawEnterAmount(currency), Markup.inlineKeyboard([[backMenuBtn(lang)]]));
});

// ─── Menu: Referrals ──────────────────────────────────────────────────────────
bot.action("menu:referrals", async (ctx) => {
  await ctx.answerCbQuery();
  const userId = String(ctx.from!.id);
  const lang = await getLang(userId);
  const user = await getUserByTelegramId(userId);
  if (!user) return;
  const count = await getReferralCount(userId);
  const link = `https://t.me/BenzGiftbot?start=ref_${user.referralCode}`;
  await editCb(ctx,
    tr(lang).referralsTitle(user.referralCode, link, count, "0.00"),
    Markup.inlineKeyboard([[backMenuBtn(lang)]]),
  );
});

// ─── Menu: My deals ───────────────────────────────────────────────────────────
bot.action("menu:mydeals", async (ctx) => {
  await ctx.answerCbQuery();
  const userId = String(ctx.from!.id);
  const lang = await getLang(userId);
  const l = tr(lang);
  const deals = await getDealsByUser(userId);

  if (!deals.length) {
    await editCb(ctx, l.myDealsEmpty,
      Markup.inlineKeyboard([
        [Markup.button.callback(l.btnNewDeal, "menu:newdeal"), Markup.button.callback(l.dealJoinBtn, "deal:join")],
        [backMenuBtn(lang)],
      ]),
    );
    return;
  }

  const [first, ...rest] = deals;
  await editCb(ctx, formatDeal(first, lang), { ...buildDealButtons(first, userId, lang) });
  for (const deal of rest) {
    await ctx.reply(formatDeal(deal, lang), { parse_mode: "HTML", ...buildDealButtons(deal, userId, lang) });
  }
});

// ─── Menu: Language ───────────────────────────────────────────────────────────
bot.action("menu:lang", async (ctx) => {
  await ctx.answerCbQuery();
  const lang = await getLang(String(ctx.from!.id));
  await editCb(ctx, tr(lang).langTitle,
    Markup.inlineKeyboard([
      [Markup.button.callback("🇷🇺 Русский", "lang:ru"), Markup.button.callback("🇬🇧 English", "lang:en")],
      [backMenuBtn(lang)],
    ]),
  );
});

bot.action(/^lang:(ru|en)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const lang = ctx.match[1] as Lang;
  await setLanguage(String(ctx.from!.id), lang);
  ctx.session = { lastBotMsgId: ctx.session.lastBotMsgId };
  await showMainMenu(ctx, lang);
});

// ─── Deal creation ────────────────────────────────────────────────────────────
bot.action("menu:newdeal", async (ctx) => {
  await ctx.answerCbQuery();
  const lang = await getLang(String(ctx.from!.id));
  const l = tr(lang);
  ctx.session = { ...ctx.session, step: "deal_role" };
  await editCb(ctx, l.dealRoleTitle,
    Markup.inlineKeyboard([
      [Markup.button.callback(l.btnBuyer, "deal:role:buyer"), Markup.button.callback(l.btnSeller, "deal:role:seller")],
      [backMenuBtn(lang)],
    ]),
  );
});

bot.action("deal:role", async (ctx) => {
  await ctx.answerCbQuery();
  const lang = await getLang(String(ctx.from!.id));
  const l = tr(lang);
  ctx.session = { ...ctx.session, step: "deal_role" };
  await editCb(ctx, l.dealRoleTitle,
    Markup.inlineKeyboard([
      [Markup.button.callback(l.btnBuyer, "deal:role:buyer"), Markup.button.callback(l.btnSeller, "deal:role:seller")],
      [backMenuBtn(lang)],
    ]),
  );
});

bot.action(/^deal:role:(buyer|seller)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const role = ctx.match[1] as "buyer" | "seller";
  const lang = await getLang(String(ctx.from!.id));
  const l = tr(lang);
  ctx.session = { ...ctx.session, step: "deal_payment", dealRole: role };
  const title = role === "seller" ? l.dealPayTitleSeller : l.dealPayTitle;
  await editCb(ctx, title,
    Markup.inlineKeyboard([
      [Markup.button.callback(l.btnPayCard, "deal:pay_method:card"), Markup.button.callback(l.btnPayStars, "deal:pay_method:stars"), Markup.button.callback(l.btnPayCrypto, "deal:pay_method:crypto")],
      [Markup.button.callback(l.btnBack, "deal:role")],
      [backMenuBtn(lang)],
    ]),
  );
});

bot.action(/^deal:pay_method:(card|stars|crypto)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const method = ctx.match[1] as "card" | "stars" | "crypto";
  const lang = await getLang(String(ctx.from!.id));
  const l = tr(lang);
  ctx.session = { ...ctx.session, dealPayment: method, step: "deal_amount" };
  const prompt = method === "stars" ? l.dealAmountStars : method === "crypto" ? l.dealAmountCrypto : l.dealAmountCard;
  await editCb(ctx, prompt,
    Markup.inlineKeyboard([
      [Markup.button.callback(l.btnBack, "deal:role")],
      [backMenuBtn(lang)],
    ]),
  );
});

// ─── Join by code ─────────────────────────────────────────────────────────────
bot.action("deal:join", async (ctx) => {
  await ctx.answerCbQuery();
  const lang = await getLang(String(ctx.from!.id));
  ctx.session = { ...ctx.session, step: "join_code" };
  await editCb(ctx, tr(lang).joinStep, Markup.inlineKeyboard([[backMenuBtn(lang)]]));
});

// ─── Deal: Pay (step 1 — confirmation screen) ────────────────────────────────
bot.action(/^deal:pay:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const code = ctx.match[1];
  const userId = String(ctx.from!.id);
  const lang = await getLang(userId);
  const l = tr(lang);

  const deal = await getDealByCode(code);
  if (!deal || deal.status !== "pending" || !deal.partnerId) {
    await ctx.answerCbQuery("❌ Сделка недоступна", { show_alert: true });
    return;
  }

  // Only buyer may pay
  const buyerId = deal.creatorRole === "buyer" ? deal.creatorId : deal.partnerId;
  if (userId !== buyerId) {
    await ctx.answerCbQuery("❌ Оплачивает только покупатель", { show_alert: true });
    return;
  }

  const cur = currencyLabel(deal.paymentMethod ?? "card");
  await editCb(ctx,
    l.payConfirmTitle(deal.amount, cur, deal.description ?? "—"),
    Markup.inlineKeyboard([
      [Markup.button.callback(l.btnConfirmPay, `deal:confirmpay:${code}`)],
    ]),
  );
});

// ─── Deal: Pay back (cancel confirmation) ────────────────────────────────────
bot.action(/^deal:pay:back:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const code = ctx.match[1];
  const lang = await getLang(String(ctx.from!.id));
  const l = tr(lang);
  const deal = await getDealByCode(code);
  if (!deal) { await showMainMenu(ctx, lang); return; }
  const cur = currencyLabel(deal.paymentMethod ?? "card");
  await editCb(ctx,
    l.youJoinedAsBuyer(deal.dealCode, deal.amount, cur, deal.description ?? "—"),
    Markup.inlineKeyboard([
      [Markup.button.callback(l.btnPay(deal.amount, cur), `deal:pay:${code}`)],
      [Markup.button.callback(l.btnCancelDeal, `deal:cancel:${code}`)],
      [backMenuBtn(lang)],
    ]),
  );
});

// ─── Deal: Confirm Pay (step 2 — actual payment) ─────────────────────────────
bot.action(/^deal:confirmpay:(.+)$/, async (ctx) => {
  const code = ctx.match[1];
  const userId = String(ctx.from!.id);
  const lang = await getLang(userId);
  const l = tr(lang);

  // Guard: only buyer may pay
  const dealCheck = await getDealByCode(code);
  if (dealCheck) {
    const buyerId = dealCheck.creatorRole === "buyer" ? dealCheck.creatorId : dealCheck.partnerId;
    if (buyerId && userId !== buyerId) {
      await ctx.answerCbQuery("❌ Оплачивает только покупатель", { show_alert: true });
      return;
    }
  }

  const deal = await markPaymentDone(code, userId);
  if (!deal) { await ctx.answerCbQuery("❌ Ошибка оплаты", { show_alert: true }); return; }
  await ctx.answerCbQuery(l.paymentAlert, { show_alert: true });

  const cur = currencyLabel(deal.paymentMethod ?? "card");
  const sellerUsername = deal.creatorRole === "seller" ? deal.creatorUsername : deal.partnerUsername;
  const sellerId       = deal.creatorRole === "seller" ? deal.creatorId       : deal.partnerId;
  const sellerName = sellerUsername ? "@" + sellerUsername : (sellerId ?? "Продавец");

  await editCb(ctx,
    l.paymentDone(deal.dealCode, sellerName, deal.amount, cur, deal.description ?? "—"),
    Markup.inlineKeyboard([
      [Markup.button.callback(l.dealDisputeBtn, `deal:dispute:${deal.dealCode}`)],
      [backMenuBtn(lang)],
    ]),
  );

  if (sellerId) {
    const nftLine = (deal.description ?? "").startsWith("http")
      ? `\n🔗 NFT/Товар: <a href="${deal.description}">${deal.description}</a>`
      : (deal.description ? `\n🔗 NFT/Товар: ${deal.description}` : "");
    await notify(ctx, sellerId,
      `💸 <b>Покупатель оплатил сделку ${deal.dealCode}!</b>\n\n` +
      `💰 Сумма: <b>${deal.amount} ${cur}</b>${nftLine}\n\n` +
      `Передайте товар менеджеру @BenzGifts_Support и подтвердите:`,
      {
        reply_markup: Markup.inlineKeyboard([
          [Markup.button.callback(l.btnSellerTransfer, `deal:transferred:${deal.dealCode}`)],
          [Markup.button.callback(l.dealDisputeBtn,    `deal:dispute:${deal.dealCode}`)],
        ]).reply_markup,
      },
    );
  }

  const buyerUser  = deal.creatorRole === "buyer" ? deal.creatorUsername : deal.partnerUsername;
  const sellerUser = deal.creatorRole === "seller" ? deal.creatorUsername : deal.partnerUsername;
  await sendLog(ctx, logDealPaid(deal, buyerUser, sellerUser, cur));
});

// ─── Deal: Seller transferred ─────────────────────────────────────────────────
bot.action(/^deal:transferred:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const code = ctx.match[1];
  const userId = String(ctx.from!.id);
  const lang = await getLang(userId);
  const l = tr(lang);
  const deal = await markSellerTransferred(code, userId);
  if (!deal) return ctx.reply("❌ Ошибка.", { parse_mode: "HTML" });

  await editCb(ctx, `✅ Отлично! Ожидайте подтверждения от покупателя.`,
    Markup.inlineKeyboard([[backMenuBtn(lang)]]),
  );

  const buyerId = deal.creatorRole === "buyer" ? deal.creatorId : deal.partnerId;
  if (buyerId) {
    await notify(ctx, buyerId, l.sellerTransferNotifyBuyer(deal.dealCode), {
      reply_markup: Markup.inlineKeyboard([
        [Markup.button.callback(l.btnConfirmReceipt, `deal:receipt:${deal.dealCode}`)],
        [Markup.button.callback(l.dealDisputeBtn,     `deal:dispute:${deal.dealCode}`)],
      ]).reply_markup,
    });
  }

  const sellerU = deal.creatorRole === "seller" ? deal.creatorUsername : deal.partnerUsername;
  const buyerU  = deal.creatorRole === "buyer"  ? deal.creatorUsername : deal.partnerUsername;
  const transCur = currencyLabel(deal.paymentMethod ?? "card");
  await sendLog(ctx, logDealTransferred(deal, sellerU, buyerU, transCur));
});

// ─── Deal: Buyer confirmed receipt ────────────────────────────────────────────
bot.action(/^deal:receipt:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const code = ctx.match[1];
  const userId = String(ctx.from!.id);
  const deal = await markBuyerConfirmed(code, userId);
  if (!deal) return ctx.reply("❌ Ошибка.", { parse_mode: "HTML" });

  const partnerIds = [deal.creatorId, deal.partnerId].filter(Boolean) as string[];
  for (const pid of partnerIds) {
    const pLang = await getLang(pid);
    await notify(ctx, pid, tr(pLang).dealCompleted(deal.dealCode));
  }

  ctx.session = { ...ctx.session, step: `review_${deal.dealCode}` };
});

// ─── Deal: Cancel ─────────────────────────────────────────────────────────────
bot.action(/^deal:cancel:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const code = ctx.match[1];
  const userId = String(ctx.from!.id);
  const lang = await getLang(userId);
  const deal = await cancelDeal(code, userId);
  if (!deal) return ctx.reply("❌ Не удалось отменить.", { parse_mode: "HTML" });
  await editCb(ctx, tr(lang).cancelDone(deal.dealCode), Markup.inlineKeyboard([[backMenuBtn(lang)]]));
});

// ─── Deal: Dispute ────────────────────────────────────────────────────────────
bot.action(/^deal:dispute:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const code = ctx.match[1];
  const lang = await getLang(String(ctx.from!.id));
  ctx.session = { ...ctx.session, step: "dispute_reason", disputeCode: code };
  await editCb(ctx, tr(lang).disputeStep(code), Markup.inlineKeyboard([[backMenuBtn(lang)]]));
});

// ─── Deal buttons builder ─────────────────────────────────────────────────────
function buildDealButtons(
  deal: { dealCode: string; status: string; creatorId: string; partnerId?: string | null },
  userId: string,
  lang: Lang,
) {
  const l = tr(lang);
  const isCreator = deal.creatorId === userId;
  const btns: ReturnType<typeof Markup.button.callback>[][] = [];
  if (deal.status === "pending" && !deal.partnerId) {
    btns.push([Markup.button.callback(l.dealJoinBtn, "deal:join")]);
    if (isCreator) btns.push([Markup.button.callback(l.btnCancelDeal, `deal:cancel:${deal.dealCode}`)]);
  }
  if (deal.status === "paid")        btns.push([Markup.button.callback(l.btnSellerTransfer, `deal:transferred:${deal.dealCode}`)], [Markup.button.callback(l.dealDisputeBtn, `deal:dispute:${deal.dealCode}`)]);
  if (deal.status === "transferred") btns.push([Markup.button.callback(l.btnConfirmReceipt, `deal:receipt:${deal.dealCode}`)],    [Markup.button.callback(l.dealDisputeBtn, `deal:dispute:${deal.dealCode}`)]);
  btns.push([backMenuBtn(lang)]);
  return Markup.inlineKeyboard(btns);
}

// ─── /goy — admin balance top-up ─────────────────────────────────────────────
bot.command("goy", async (ctx) => {
  if (ctx.chat.id !== BENZTEAM_CHAT_ID) return;

  const parts = ctx.message.text.split(/\s+/);
  if (parts.length < 3 || !parts[1].startsWith("@")) {
    return ctx.reply(tr("ru").goyUsage, { parse_mode: "HTML" });
  }
  const username = parts[1].replace("@", "");
  const amount = parseFloat(parts[2]);
  const currency = parts[3]?.toUpperCase() ?? "RUB";
  if (isNaN(amount) || amount <= 0) return ctx.reply("❌ Укажите корректную сумму.", { parse_mode: "HTML" });
  const user = await getUserByUsername(username);
  if (!user) return ctx.reply(tr("ru").goyNoUser, { parse_mode: "HTML" });
  await addBalance(user.telegramId, amount, currency);
  return ctx.reply(tr("ru").goyAdded(amount, currency), { parse_mode: "HTML" });
});

bot.action(/^goy:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const currency = ctx.match[1];
  const lang = await getLang(String(ctx.from!.id));
  ctx.session = { ...ctx.session, step: "goy_amount", goyCurrency: currency };
  await editCb(ctx, tr(lang).goyEnterAmount(currency));
});

// ─── /setlogs ─────────────────────────────────────────────────────────────────
bot.command("setlogs", async (ctx) => {
  if (ctx.chat.id !== BENZTEAM_CHAT_ID) return;
  const threadId = (ctx.message as { message_thread_id?: number }).message_thread_id;
  if (!threadId) return ctx.reply("❌ Запустите эту команду внутри темы #Логи");
  await setLogsThreadId(threadId);
  await ctx.reply(`✅ Тема для логов установлена (ID: ${threadId})`);
});

// ─── /setdeals ────────────────────────────────────────────────────────────────
bot.command("setdeals", async (ctx) => {
  const chatId = ctx.chat.id;
  if (chatId !== BENZTEAM_CHAT_ID) return;
  const parts = ctx.message.text.split(/\s+/);
  if (parts.length < 3 || !parts[1].startsWith("@")) return ctx.reply(tr("ru").setDealsUsage, { parse_mode: "HTML" });
  const username = parts[1].replace("@", "");
  const count = parseInt(parts[2], 10);
  if (isNaN(count) || count < 0) return ctx.reply("❌ Укажите корректное число.", { parse_mode: "HTML" });
  const user = await getUserByUsername(username);
  if (!user) return ctx.reply(tr("ru").setDealsNoUser, { parse_mode: "HTML" });
  await setDealsCount(user.telegramId, count);
  await ctx.reply(tr("ru").setDealsDone(username, count), { parse_mode: "HTML" });
});

async function deleteUserMsg(ctx: BotContext): Promise<void> {
  if (ctx.chat?.id && (ctx.message as { message_id?: number })?.message_id) {
    await ctx.telegram.deleteMessage(ctx.chat.id, (ctx.message as { message_id: number }).message_id).catch(() => {});
  }
}

// ─── Text messages ────────────────────────────────────────────────────────────
bot.on(message("text"), async (ctx) => {
  const step = ctx.session.step;
  const text = ctx.message.text.trim();
  const userId = String(ctx.from!.id);
  const lang = await getLang(userId);
  const l = tr(lang);

  if (!step) {
    removeReplyKeyboard(ctx).catch(() => {});
    return;
  }

  if (step === "req_ton" || step === "req_card" || step === "req_tg" || step === "req_usdt") {
    const type = step.slice(4) as "ton" | "card" | "tg" | "usdt";
    await setWallet(userId, type, text);
    const user = await getUserByTelegramId(userId);
    ctx.session = { lastBotMsgId: ctx.session.lastBotMsgId };
    await editTracked(ctx,
      l.requisitesTitle(user?.tonWallet, user?.cardNumber, user?.tgUsernameReq, user?.usdtWallet),
      Markup.inlineKeyboard([
        [Markup.button.callback(l.btnBindTon,  "req:ton"),  Markup.button.callback(l.btnBindCard, "req:card")],
        [Markup.button.callback(l.btnBindTg,   "req:tg"),   Markup.button.callback(l.btnBindUsdt, "req:usdt")],
        [backMenuBtn(lang)],
      ]),
    );
    deleteUserMsg(ctx);
    return;
  }

  if (step === "deal_amount") {
    const amount = parseFloat(text.replace(",", "."));
    if (isNaN(amount) || amount <= 0) {
      await editTracked(ctx, l.dealInvalidAmount,
        Markup.inlineKeyboard([[Markup.button.callback(l.btnBack, "deal:role")], [backMenuBtn(lang)]]),
      );
      deleteUserMsg(ctx);
      return;
    }
    ctx.session = { ...ctx.session, dealAmount: String(amount), step: "deal_desc" };
    await editTracked(ctx, l.dealDescTitle,
      Markup.inlineKeyboard([[Markup.button.callback(l.btnBack, `deal:pay_method:${ctx.session.dealPayment ?? "card"}`)], [backMenuBtn(lang)]]),
    );
    deleteUserMsg(ctx);
    return;
  }

  if (step === "deal_desc") {
    const from = ctx.from!;
    const role = ctx.session.dealRole ?? "seller";
    const method = ctx.session.dealPayment ?? "card";
    const cur = currencyLabel(method);
    const roleLabel = role === "buyer" ? l.roleBuyer : l.roleSeller;

    const deal = await createDeal({
      title: text, description: text, amount: ctx.session.dealAmount ?? "0", currency: cur,
      creatorId: userId, creatorUsername: from.username ?? null, creatorRole: role,
      partnerId: null, partnerUsername: null, paymentMethod: method,
      paymentDone: 0, sellerTransferred: 0, buyerConfirmedReceipt: 0,
      sellerId: null, sellerUsername: null, buyerId: null, buyerUsername: null,
      disputeReason: null, reviewText: null,
    });

    const link = dealInviteLink(deal.dealCode);
    ctx.session = { lastBotMsgId: ctx.session.lastBotMsgId };
    await editTracked(ctx,
      l.dealCreated(deal.dealCode, roleLabel, cur, deal.amount, text, link),
      Markup.inlineKeyboard([
        [Markup.button.callback(l.btnCancelDeal, `deal:cancel:${deal.dealCode}`)],
        [backMenuBtn(lang)],
      ]),
    );
    ctx.telegram.deleteMessage(ctx.chat!.id, ctx.message!.message_id).catch(() => {});
    await sendLog(ctx, logDealCreated(deal, from.username, cur));
    return;
  }

  if (step === "join_code") {
    const code = text.replace(/\s/g, "");
    const deal = await getDealByCode(code);
    if (!deal) {
      await editTracked(ctx, l.joinNotFound, Markup.inlineKeyboard([[backMenuBtn(lang)]]));
      deleteUserMsg(ctx);
      return;
    }
    if (deal.creatorId === userId) {
      await editTracked(ctx, l.joinOwnDeal, Markup.inlineKeyboard([[backMenuBtn(lang)]]));
      deleteUserMsg(ctx);
      return;
    }
    if (deal.status !== "pending" || deal.partnerId) {
      await editTracked(ctx, l.joinUnavailable, Markup.inlineKeyboard([[backMenuBtn(lang)]]));
      deleteUserMsg(ctx);
      return;
    }
    const updated = await joinDeal(code, userId, ctx.from!.username ?? null);
    if (!updated) {
      await editTracked(ctx, l.joinUnavailable, Markup.inlineKeyboard([[backMenuBtn(lang)]]));
      deleteUserMsg(ctx);
      return;
    }

    const partnerName = ctx.from!.username ? "@" + ctx.from!.username : ctx.from!.first_name;
    const partnerRole = updated.creatorRole === "buyer" ? l.roleSeller : l.roleBuyer;
    const cur = currencyLabel(updated.paymentMethod ?? "card");

    ctx.session = { lastBotMsgId: ctx.session.lastBotMsgId };

    if (updated.creatorRole === "buyer") {
      await notify(ctx, updated.creatorId,
        l.partnerJoined(partnerName, updated.dealCode, partnerRole, updated.amount, cur, updated.description ?? "—"),
        {
          reply_markup: Markup.inlineKeyboard([
            [Markup.button.callback(l.btnPay(updated.amount, cur), `deal:pay:${updated.dealCode}`)],
            [Markup.button.callback(l.btnCancelDeal, `deal:cancel:${updated.dealCode}`)],
          ]).reply_markup,
        },
      );
      await editTracked(ctx,
        l.youJoinedAsSeller(updated.dealCode, updated.amount, cur, updated.description ?? "—"),
        Markup.inlineKeyboard([[backMenuBtn(lang)]]),
      );
    } else {
      await notify(ctx, updated.creatorId,
        l.partnerJoinedSeller(partnerName, updated.dealCode, updated.amount, cur, updated.description ?? "—"),
      );
      await editTracked(ctx,
        l.youJoinedAsBuyer(updated.dealCode, updated.amount, cur, updated.description ?? "—"),
        Markup.inlineKeyboard([
          [Markup.button.callback(l.btnPay(updated.amount, cur), `deal:pay:${updated.dealCode}`)],
          [Markup.button.callback(l.btnCancelDeal, `deal:cancel:${updated.dealCode}`)],
          [backMenuBtn(lang)],
        ]),
      );
    }
    deleteUserMsg(ctx);
    return;
  }

  if (step === "dispute_reason") {
    const code = ctx.session.disputeCode!;
    ctx.session = { lastBotMsgId: ctx.session.lastBotMsgId };
    const deal = await disputeDeal(code, userId, text);
    if (!deal) { await showMainMenu(ctx, lang); deleteUserMsg(ctx); return; }
    const otherId = deal.creatorId === userId ? deal.partnerId : deal.creatorId;
    if (otherId) await notify(ctx, otherId, l.disputeNotify(code, text));
    await editTracked(ctx, l.disputeOpened(code), Markup.inlineKeyboard([[backMenuBtn(lang)]]));
    deleteUserMsg(ctx);
    return;
  }

  if (step?.startsWith("review_")) {
    const code = step.slice(7);
    ctx.session = { lastBotMsgId: ctx.session.lastBotMsgId };
    const deal = await saveReview(code, text);
    if (deal) {
      const otherId = deal.creatorId === userId ? deal.partnerId : deal.creatorId;
      if (otherId) await notify(ctx, otherId, l.reviewSent(text));
    }
    deleteUserMsg(ctx);
    await ctx.reply(l.reviewDone, { parse_mode: "HTML" });
    await showMainMenu(ctx, lang);
    return;
  }

  if (step === "goy_amount") {
    const amount = parseFloat(text.replace(",", "."));
    if (isNaN(amount) || amount <= 0) {
      deleteUserMsg(ctx);
      await ctx.reply(l.dealInvalidAmount, { parse_mode: "HTML" });
      return;
    }
    const currency = ctx.session.goyCurrency ?? "RUB";
    await addBalance(userId, amount, currency);
    ctx.session = { lastBotMsgId: ctx.session.lastBotMsgId };
    await editTracked(ctx, l.goyAdded(amount, currency), Markup.inlineKeyboard([[backMenuBtn(lang)]]));
    deleteUserMsg(ctx);
    return;
  }

  if (step === "withdraw_amount") {
    const amount = parseFloat(text.replace(",", "."));
    const currency = ctx.session.withdrawCurrency ?? "RUB";
    if (isNaN(amount) || amount <= 0) {
      await editTracked(ctx, l.dealInvalidAmount, Markup.inlineKeyboard([[backMenuBtn(lang)]]));
      deleteUserMsg(ctx);
      return;
    }
    const ok = await subtractBalance(userId, amount, currency);
    ctx.session = { lastBotMsgId: ctx.session.lastBotMsgId };
    if (!ok) {
      await editTracked(ctx, l.withdrawInsufficient, Markup.inlineKeyboard([[backMenuBtn(lang)]]));
      deleteUserMsg(ctx);
      return;
    }
    await editTracked(ctx, l.withdrawSuccess(String(amount), currency), Markup.inlineKeyboard([[backMenuBtn(lang)]]));
    deleteUserMsg(ctx);
    return;
  }
});

// ─── Launch ───────────────────────────────────────────────────────────────────
export async function startBot(): Promise<void> {
  await bot.telegram.setMyCommands([
    { command: "start", description: "Запуск бота" },
  ]);
  bot.launch({ dropPendingUpdates: true });
  logger.info("Telegram bot started");
  process.once("SIGINT",  () => bot.stop("SIGINT"));
  process.once("SIGTERM", () => bot.stop("SIGTERM"));
}

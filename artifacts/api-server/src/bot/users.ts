import { db } from "@workspace/db";
import { usersTable, referralsTable, type User } from "@workspace/db";
import { eq, count, sql } from "drizzle-orm";
import crypto from "crypto";

function generateReferralCode(): string {
  return crypto.randomBytes(4).toString("base64url").toUpperCase().slice(0, 6);
}

export async function getOrCreateUser(
  telegramId: string,
  username: string | undefined,
  firstName: string | undefined,
  referredByCode?: string,
): Promise<User> {
  const [existing] = await db.select().from(usersTable).where(eq(usersTable.telegramId, telegramId));

  if (existing) {
    await db.update(usersTable)
      .set({ username: username ?? null, firstName: firstName ?? null, updatedAt: new Date() })
      .where(eq(usersTable.telegramId, telegramId));
    return existing;
  }

  let referralCode = generateReferralCode();
  for (let i = 0; i < 5; i++) {
    const [clash] = await db.select().from(usersTable).where(eq(usersTable.referralCode, referralCode));
    if (!clash) break;
    referralCode = generateReferralCode();
  }

  const [created] = await db.insert(usersTable).values({
    telegramId, username: username ?? null, firstName: firstName ?? null,
    language: "ru", referralCode, referredBy: referredByCode ?? null,
    balance: "0", tonBalance: "0", usdtBalance: "0", rubBalance: "0",
    uahBalance: "0", bynBalance: "0", dealsCount: 0, requisites: null,
  }).returning();

  if (referredByCode) {
    const [referrer] = await db.select().from(usersTable).where(eq(usersTable.referralCode, referredByCode));
    if (referrer && referrer.telegramId !== telegramId) {
      await db.insert(referralsTable)
        .values({ referrerId: referrer.telegramId, referredId: telegramId })
        .onConflictDoNothing();
    }
  }
  return created;
}

export async function getUserByTelegramId(telegramId: string): Promise<User | null> {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.telegramId, telegramId));
  return user ?? null;
}

export async function getUserByUsername(username: string): Promise<User | null> {
  const clean = username.replace(/^@/, "");
  const [user] = await db.select().from(usersTable).where(eq(usersTable.username, clean));
  return user ?? null;
}

export async function setLanguage(telegramId: string, lang: string): Promise<void> {
  await db.update(usersTable).set({ language: lang, updatedAt: new Date() }).where(eq(usersTable.telegramId, telegramId));
}

export async function getReferralCount(telegramId: string): Promise<number> {
  const [row] = await db.select({ cnt: count() }).from(referralsTable).where(eq(referralsTable.referrerId, telegramId));
  return Number(row?.cnt ?? 0);
}

export async function addBalance(telegramId: string, amount: number, currency = "RUB"): Promise<void> {
  const cur = currency.toUpperCase();
  if (cur === "TON")        await db.execute(sql`UPDATE users SET ton_balance  = COALESCE(ton_balance,  0) + ${amount}, updated_at = now() WHERE telegram_id = ${telegramId}`);
  else if (cur === "USDT")  await db.execute(sql`UPDATE users SET usdt_balance = COALESCE(usdt_balance, 0) + ${amount}, updated_at = now() WHERE telegram_id = ${telegramId}`);
  else if (cur === "UAH")   await db.execute(sql`UPDATE users SET uah_balance  = COALESCE(uah_balance,  0) + ${amount}, updated_at = now() WHERE telegram_id = ${telegramId}`);
  else if (cur === "BYN")   await db.execute(sql`UPDATE users SET byn_balance  = COALESCE(byn_balance,  0) + ${amount}, updated_at = now() WHERE telegram_id = ${telegramId}`);
  else if (cur === "STARS") await db.execute(sql`UPDATE users SET balance = COALESCE(balance, 0) + ${amount}, updated_at = now() WHERE telegram_id = ${telegramId}`);
  else                      await db.execute(sql`UPDATE users SET rub_balance  = COALESCE(rub_balance,  0) + ${amount}, updated_at = now() WHERE telegram_id = ${telegramId}`);
}

export async function subtractBalance(telegramId: string, amount: number, currency: string): Promise<boolean> {
  const user = await getUserByTelegramId(telegramId);
  if (!user) return false;
  const cur = currency.toUpperCase();
  const fieldMap: Record<string, keyof User> = { TON: "tonBalance", USDT: "usdtBalance", RUB: "rubBalance", UAH: "uahBalance", BYN: "bynBalance", STARS: "balance" };
  const field = fieldMap[cur] ?? "rubBalance";
  const current = parseFloat(String(user[field] ?? "0"));
  if (current < amount) return false;
  if (cur === "TON")        await db.execute(sql`UPDATE users SET ton_balance  = ton_balance  - ${amount}, updated_at = now() WHERE telegram_id = ${telegramId}`);
  else if (cur === "USDT")  await db.execute(sql`UPDATE users SET usdt_balance = usdt_balance - ${amount}, updated_at = now() WHERE telegram_id = ${telegramId}`);
  else if (cur === "UAH")   await db.execute(sql`UPDATE users SET uah_balance  = uah_balance  - ${amount}, updated_at = now() WHERE telegram_id = ${telegramId}`);
  else if (cur === "BYN")   await db.execute(sql`UPDATE users SET byn_balance  = byn_balance  - ${amount}, updated_at = now() WHERE telegram_id = ${telegramId}`);
  else if (cur === "STARS") await db.execute(sql`UPDATE users SET balance = balance - ${amount}, updated_at = now() WHERE telegram_id = ${telegramId}`);
  else                      await db.execute(sql`UPDATE users SET rub_balance = rub_balance - ${amount}, updated_at = now() WHERE telegram_id = ${telegramId}`);
  return true;
}

export async function setDealsCount(telegramId: string, count: number): Promise<void> {
  await db.execute(sql`UPDATE users SET deals_count = ${count}, updated_at = now() WHERE telegram_id = ${telegramId}`);
}

export async function setWallet(telegramId: string, type: "ton" | "card" | "tg" | "usdt", value: string): Promise<void> {
  if (type === "ton")       await db.update(usersTable).set({ tonWallet: value,      updatedAt: new Date() }).where(eq(usersTable.telegramId, telegramId));
  else if (type === "card") await db.update(usersTable).set({ cardNumber: value,    updatedAt: new Date() }).where(eq(usersTable.telegramId, telegramId));
  else if (type === "tg")   await db.update(usersTable).set({ tgUsernameReq: value, updatedAt: new Date() }).where(eq(usersTable.telegramId, telegramId));
  else if (type === "usdt") await db.update(usersTable).set({ usdtWallet: value,    updatedAt: new Date() }).where(eq(usersTable.telegramId, telegramId));
}

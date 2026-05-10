import { pgTable, text, serial, timestamp, numeric, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  telegramId: text("telegram_id").notNull().unique(),
  username: text("username"),
  firstName: text("first_name"),
  language: text("language").notNull().default("ru"),
  referralCode: text("referral_code").notNull().unique(),
  referredBy: text("referred_by"),
  balance: numeric("balance", { precision: 18, scale: 2 }).notNull().default("0"),
  tonBalance:  numeric("ton_balance",  { precision: 18, scale: 2 }).notNull().default("0"),
  usdtBalance: numeric("usdt_balance", { precision: 18, scale: 2 }).notNull().default("0"),
  rubBalance:  numeric("rub_balance",  { precision: 18, scale: 2 }).notNull().default("0"),
  uahBalance:  numeric("uah_balance",  { precision: 18, scale: 2 }).notNull().default("0"),
  bynBalance:  numeric("byn_balance",  { precision: 18, scale: 2 }).notNull().default("0"),
  tonWallet:      text("ton_wallet"),
  cardNumber:     text("card_number"),
  tgUsernameReq:  text("tg_username_req"),
  usdtWallet:     text("usdt_wallet"),
  requisites: text("requisites"),
  dealsCount: integer("deals_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const referralsTable = pgTable("referrals", {
  id: serial("id").primaryKey(),
  referrerId: text("referrer_id").notNull(),
  referredId: text("referred_id").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
export type Referral = typeof referralsTable.$inferSelect;

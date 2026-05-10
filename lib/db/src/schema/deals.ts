import { pgTable, text, serial, timestamp, numeric, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const dealsTable = pgTable("deals", {
  id: serial("id").primaryKey(),
  dealCode: text("deal_code").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("RUB"),
  creatorId: text("creator_id").notNull(),
  creatorUsername: text("creator_username"),
  creatorRole: text("creator_role").notNull().default("seller"),
  partnerId: text("partner_id"),
  partnerUsername: text("partner_username"),
  paymentMethod: text("payment_method").notNull().default("card"),
  status: text("status").notNull().default("pending"),
  paymentDone: integer("payment_done").notNull().default(0),
  sellerTransferred: integer("seller_transferred").notNull().default(0),
  buyerConfirmedReceipt: integer("buyer_confirmed_receipt").notNull().default(0),
  sellerId: text("seller_id"),
  sellerUsername: text("seller_username"),
  buyerId: text("buyer_id"),
  buyerUsername: text("buyer_username"),
  disputeReason: text("dispute_reason"),
  reviewText: text("review_text"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertDealSchema = createInsertSchema(dealsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertDeal = z.infer<typeof insertDealSchema>;
export type Deal = typeof dealsTable.$inferSelect;

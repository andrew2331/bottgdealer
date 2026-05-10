import { db } from "@workspace/db";
import { dealsTable, type Deal, type InsertDeal } from "@workspace/db";
import { eq, or } from "drizzle-orm";
import crypto from "crypto";
import { tr, type Lang } from "./i18n";

const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateDealCode(): string {
  const bytes = crypto.randomBytes(5);
  let code = "#BNZ";
  for (let i = 0; i < 5; i++) {
    code += ALPHA[bytes[i] % ALPHA.length];
  }
  return code;
}

export function dealInviteLink(dealCode: string): string {
  const code = dealCode.replace("#", "");
  return `https://t.me/BenzGiftbot?start=deal_${code}`;
}

export function currencyLabel(paymentMethod: string): string {
  if (paymentMethod === "stars") return "STARS";
  if (paymentMethod === "crypto") return "USDT";
  return "RUB";
}

export async function createDeal(data: Omit<InsertDeal, "dealCode" | "status">): Promise<Deal> {
  const dealCode = generateDealCode();
  const [deal] = await db
    .insert(dealsTable)
    .values({ ...data, dealCode, status: "pending" })
    .returning();
  return deal;
}

export async function getDealByCode(dealCode: string): Promise<Deal | null> {
  const normalized = dealCode.startsWith("#") ? dealCode.toUpperCase() : ("#" + dealCode).toUpperCase();
  const [deal] = await db
    .select()
    .from(dealsTable)
    .where(eq(dealsTable.dealCode, normalized));
  return deal ?? null;
}

export async function getDealsByUser(userId: string): Promise<Deal[]> {
  return db
    .select()
    .from(dealsTable)
    .where(or(eq(dealsTable.creatorId, userId), eq(dealsTable.partnerId, userId)));
}

export async function joinDeal(dealCode: string, userId: string, username: string | null): Promise<Deal | null> {
  const deal = await getDealByCode(dealCode);
  if (!deal || deal.status !== "pending" || deal.creatorId === userId) return null;
  const [updated] = await db
    .update(dealsTable)
    .set({ partnerId: userId, partnerUsername: username, updatedAt: new Date() })
    .where(eq(dealsTable.dealCode, deal.dealCode))
    .returning();
  return updated ?? null;
}

export async function markPaymentDone(dealCode: string, userId: string): Promise<Deal | null> {
  const deal = await getDealByCode(dealCode);
  if (!deal || deal.status !== "pending" || !deal.partnerId) return null;
  // Only the buyer may trigger payment
  const buyerId = deal.creatorRole === "buyer" ? deal.creatorId : deal.partnerId;
  if (userId !== buyerId) return null;
  const [updated] = await db
    .update(dealsTable)
    .set({ paymentDone: 1, status: "paid", updatedAt: new Date() })
    .where(eq(dealsTable.dealCode, deal.dealCode))
    .returning();
  return updated ?? null;
}

export async function markSellerTransferred(dealCode: string, userId: string): Promise<Deal | null> {
  const deal = await getDealByCode(dealCode);
  if (!deal || deal.status !== "paid") return null;
  const [updated] = await db
    .update(dealsTable)
    .set({ sellerTransferred: 1, status: "transferred", updatedAt: new Date() })
    .where(eq(dealsTable.dealCode, deal.dealCode))
    .returning();
  return updated ?? null;
}

export async function markBuyerConfirmed(dealCode: string, userId: string): Promise<Deal | null> {
  const deal = await getDealByCode(dealCode);
  if (!deal || deal.status !== "transferred") return null;
  const [updated] = await db
    .update(dealsTable)
    .set({ buyerConfirmedReceipt: 1, status: "completed", updatedAt: new Date() })
    .where(eq(dealsTable.dealCode, deal.dealCode))
    .returning();
  return updated ?? null;
}

export async function saveReview(dealCode: string, reviewText: string): Promise<Deal | null> {
  const deal = await getDealByCode(dealCode);
  if (!deal) return null;
  const [updated] = await db
    .update(dealsTable)
    .set({ reviewText, updatedAt: new Date() })
    .where(eq(dealsTable.dealCode, deal.dealCode))
    .returning();
  return updated ?? null;
}

export async function cancelDeal(dealCode: string, userId: string): Promise<Deal | null> {
  const deal = await getDealByCode(dealCode);
  if (!deal || deal.creatorId !== userId || deal.status !== "pending") return null;
  const [updated] = await db
    .update(dealsTable)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(eq(dealsTable.dealCode, deal.dealCode))
    .returning();
  return updated ?? null;
}

export async function disputeDeal(dealCode: string, userId: string, reason: string): Promise<Deal | null> {
  const deal = await getDealByCode(dealCode);
  if (!deal) return null;
  if (deal.creatorId !== userId && deal.partnerId !== userId) return null;
  if (!["pending", "paid", "transferred"].includes(deal.status)) return null;
  const [updated] = await db
    .update(dealsTable)
    .set({ status: "disputed", disputeReason: reason, updatedAt: new Date() })
    .where(eq(dealsTable.dealCode, deal.dealCode))
    .returning();
  return updated ?? null;
}

export function formatDeal(deal: Deal, lang: Lang = "ru"): string {
  const l = tr(lang);
  const statusLabel: Record<string, string> = {
    pending:     l.statusPending,
    paid:        l.statusPaid,
    transferred: l.statusTransferred,
    completed:   l.statusCompleted,
    disputed:    l.statusDisputed,
    cancelled:   l.statusCancelled,
  };
  const cur = currencyLabel(deal.paymentMethod ?? "card");
  const curIcon = cur === "STARS" ? "⭐️" : cur === "USDT" ? "💲" : "💳";
  const roleIcon = deal.creatorRole === "buyer" ? "💸" : "🎁";

  let text = `🔑 <b>Сделка ${deal.dealCode}</b>\n`;
  text += `${roleIcon} Роль создателя: <b>${deal.creatorRole === "buyer" ? l.roleBuyer : l.roleSeller}</b>\n`;
  text += `${curIcon} Валюта: <b>${cur}</b>\n`;
  text += `💰 Сумма: <b>${deal.amount}</b>\n`;
  text += `✍️ Описание: ${deal.description ?? "—"}\n`;
  text += `📊 Статус: <b>${statusLabel[deal.status] ?? deal.status}</b>\n`;
  if (deal.partnerId) {
    text += `👤 Партнёр: ${deal.partnerUsername ? "@" + deal.partnerUsername : deal.partnerId}\n`;
  }
  const link = dealInviteLink(deal.dealCode);
  if (deal.status === "pending" && !deal.partnerId) {
    text += `\n🔗 Ссылка для партнёра:\n<code>${link}</code>`;
  }
  return text;
}

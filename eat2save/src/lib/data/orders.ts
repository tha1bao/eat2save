import { and, asc, desc, eq, gte, inArray, isNull, lt, lte, sql } from "drizzle-orm";
import { schema, type Db } from "../../db/client";
import { cancelRefundAmount, canCustomerCancel, canMerchantCancel } from "../rules/cancel";
import { isDealOrderable, orderCutoff } from "../rules/deal";
import { generatePaymentCode, isValidQty, paymentDeadline } from "../rules/order";
import { taxBpsFor } from "../rules/payout";
import { canConfirmPickup, generatePickupCode, normalizePickupCode, PICKUP_GRACE, pickupWindowFloor } from "../rules/pickup";
import { earnsPoints, pointsEarned } from "../rules/points";
import { computeAmountDue } from "../rules/pricing";
import { canPlaceOrder } from "../rules/roles";
import type { Settings } from "../rules/settings";
import { MINUTE } from "../rules/time";
import { firstOrderVoucher, PAID_ORDER_STATUSES } from "../rules/voucher";
import { decideWebhook, extractPaymentCode, type SepayPayload } from "../rules/webhook";
import { AppError, badRequest, changes, conflict, newId, notFound, requireActor, requireRole, type Actor } from "./common";
import {
  awardOrderPoints,
  pointsBalance,
  redeemInsertStmt,
  returnRedeemedPoints,
  rewardReferrerIfFirstOrder,
} from "./points";
import { getMyStore } from "./stores";

export type Order = typeof schema.orders.$inferSelect;

function isUniqueError(e: unknown, needle: string): boolean {
  const msg = String((e as Error)?.message ?? e) + String((e as { cause?: Error })?.cause?.message ?? "");
  return /UNIQUE constraint failed/i.test(msg) && msg.includes(needle);
}

/** Trả suất về deal (dùng khi đơn hết hạn/hủy). */
function releaseStockStmt(db: Db, dealId: string, qty: number) {
  return db
    .update(schema.deals)
    .set({ qtyRemaining: sql`MIN(${schema.deals.qtyTotal}, ${schema.deals.qtyRemaining} + ${qty})` })
    .where(eq(schema.deals.id, dealId));
}

// ───────────── Tạo đơn (BR-03, BR-11, BR-12, BR-13, BR-14, BR-16, BR-26, BR-27) ─────────────
export async function createOrder(
  db: Db,
  actor: Actor | null,
  input: { dealId: string; qty: number; usePoints: number },
  now: number,
  settings: Settings,
): Promise<Order> {
  const a = requireActor(actor);
  if (!canPlaceOrder(a)) {
    if (a.role !== "customer") throw new AppError(403, "Chỉ tài khoản khách mới đặt được đơn");
    throw new AppError(403, "Vui lòng xác minh email trước khi đặt đơn", "email_unverified");
  }
  if (!isValidQty(input.qty)) throw badRequest("Mỗi đơn 1–3 suất");

  const row = await db
    .select({ deal: schema.deals, storeStatus: schema.stores.status, taxType: schema.stores.taxType })
    .from(schema.deals)
    .innerJoin(schema.stores, eq(schema.stores.id, schema.deals.storeId))
    .where(eq(schema.deals.id, input.dealId))
    .get();
  if (!row || row.storeStatus !== "active") throw notFound("Không tìm thấy deal");
  const { deal } = row;
  if (!isDealOrderable(deal, now)) throw conflict("Deal đã hết suất hoặc đã ngừng nhận đơn");
  if (deal.qtyRemaining < input.qty) throw conflict(`Chỉ còn ${deal.qtyRemaining} suất`);

  // BR-26: voucher đơn đầu tự áp (đơn đã hủy/hoàn/hết hạn trả lại quyền dùng voucher).
  const [paid, held] = await Promise.all([
    hasPaidOrderQuery(db, a.id).get(),
    db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .where(and(eq(schema.orders.userId, a.id), eq(schema.orders.status, "pending_payment"), sql`${schema.orders.voucherAmount} > 0`))
      .get(),
  ]);
  const voucher = firstOrderVoucher({ hasPaidOrder: !!paid, voucherHeldByOtherOrder: !!held }, settings);
  const balance = input.usePoints > 0 ? await pointsBalance(db, a.id) : 0;
  const amount = computeAmountDue({
    unitPrice: deal.price,
    qty: input.qty,
    voucher,
    pointsRequested: input.usePoints,
    pointsBalance: balance,
    settings,
  });

  // BR-12: giữ suất bằng một câu UPDATE có điều kiện.
  const reserve = await db
    .update(schema.deals)
    .set({ qtyRemaining: sql`${schema.deals.qtyRemaining} - ${input.qty}` })
    .where(
      and(
        eq(schema.deals.id, deal.id),
        eq(schema.deals.status, "open"),
        gte(schema.deals.qtyRemaining, input.qty),
        gte(schema.deals.pickupEnd, now + 30 * MINUTE),
      ),
    )
    .run();
  if (changes(reserve) === 0) throw conflict("Deal vừa hết suất, vui lòng chọn deal khác");

  const base = {
    userId: a.id,
    storeId: deal.storeId,
    dealId: deal.id,
    qty: input.qty,
    unitPrice: deal.price,
    subtotal: amount.subtotal,
    voucherAmount: amount.voucherApplied,
    pointsUsed: amount.pointsUsed,
    pointsDiscount: amount.pointsDiscount,
    amountDue: amount.amountDue,
    commissionBps: settings.commissionBps,
    feeBps: settings.paymentFeeBps,
    taxBps: taxBpsFor(row.taxType, settings),
    status: "pending_payment" as const,
    createdAt: now,
    expiresAt: paymentDeadline(now, deal.pickupEnd),
  };

  let order: Order | null = null;
  for (let attempt = 0; attempt < 4 && !order; attempt++) {
    const candidate = { ...base, id: newId(), paymentCode: generatePaymentCode() };
    try {
      await db.insert(schema.orders).values(candidate).run();
      order = (await db.select().from(schema.orders).where(eq(schema.orders.id, candidate.id)).get()) ?? null;
    } catch (e) {
      if (isUniqueError(e, "payment_code")) continue;
      await releaseStockStmt(db, deal.id, input.qty).run();
      if (isUniqueError(e, "orders.user_id")) throw conflict("Voucher đơn đầu đang được dùng cho một đơn khác");
      throw e;
    }
  }
  if (!order) {
    await releaseStockStmt(db, deal.id, input.qty).run();
    throw new AppError(500, "Không tạo được mã thanh toán, vui lòng thử lại");
  }

  if (order.pointsUsed > 0) {
    const redeemed = await redeemInsertStmt(db, a.id, order.pointsUsed, order.id, now);
    if (changes(redeemed) === 0) {
      await db.batch([
        db.update(schema.orders).set({ status: "expired" }).where(and(eq(schema.orders.id, order.id), eq(schema.orders.status, "pending_payment"))),
        releaseStockStmt(db, deal.id, input.qty),
      ]);
      throw conflict("Số dư điểm vừa thay đổi, vui lòng đặt lại");
    }
  }
  return order;
}

/** Ước tính cho form đặt đơn: số dư điểm và voucher đơn đầu (server vẫn tính lại khi tạo đơn). */
export async function orderFormContext(db: Db, actor: Actor | null, settings: Settings) {
  if (!actor || actor.role !== "customer") return { balance: 0, voucher: 0 };
  const [balance, paid] = await Promise.all([pointsBalance(db, actor.id), hasPaidOrderQuery(db, actor.id).get()]);
  return { balance, voucher: firstOrderVoucher({ hasPaidOrder: !!paid, voucherHeldByOtherOrder: false }, settings) };
}

/** BR-26: tài khoản đã có đơn paid/completed/no_show (đơn hủy/hoàn/hết hạn không tính). */
function hasPaidOrderQuery(db: Db, userId: string) {
  return db
    .select({ id: schema.orders.id })
    .from(schema.orders)
    .where(and(eq(schema.orders.userId, userId), inArray(schema.orders.status, [...PAID_ORDER_STATUSES])))
    .limit(1);
}

// ───────────── Hết hạn thanh toán (BR-13) ─────────────
export async function expireOrder(db: Db, order: Pick<Order, "id" | "dealId" | "qty" | "userId" | "pointsUsed">, now: number): Promise<boolean> {
  const res = await db
    .update(schema.orders)
    .set({ status: "expired" })
    .where(and(eq(schema.orders.id, order.id), eq(schema.orders.status, "pending_payment"), lt(schema.orders.expiresAt, now)))
    .run();
  if (changes(res) === 0) return false;
  await releaseStockStmt(db, order.dealId, order.qty).run();
  if (order.pointsUsed > 0) await returnRedeemedPoints(db, order.userId, order.id, now);
  return true;
}

export async function sweepExpiredOrders(db: Db, now: number): Promise<number> {
  const due = await db
    .select()
    .from(schema.orders)
    .where(and(eq(schema.orders.status, "pending_payment"), lt(schema.orders.expiresAt, now)))
    .limit(200)
    .all();
  let n = 0;
  for (const o of due) if (await expireOrder(db, o, now)) n++;
  return n;
}

// ───────────── Webhook SePay (BR-15, BR-34) ─────────────
export type WebhookResult =
  | { status: "duplicate" }
  | { status: "ignored" }
  | { status: "manual"; reason: string; orderId?: string }
  | { status: "paid"; orderId: string; overpaid: number };

export async function processSepayWebhook(db: Db, p: SepayPayload, now: number): Promise<WebhookResult> {
  const code = extractPaymentCode(p);
  // Chống trùng: id giao dịch SePay là khóa chính.
  const ins = await db
    .insert(schema.sepayTransactions)
    .values({ sepayId: p.id, paymentCode: code, amount: p.transferAmount, transferType: p.transferType, outcome: "processing", receivedAt: now })
    .onConflictDoNothing()
    .run();
  if (changes(ins) === 0) return { status: "duplicate" };

  const finish = async (outcome: string, orderId?: string) =>
    db.update(schema.sepayTransactions).set({ outcome, orderId: orderId ?? null }).where(eq(schema.sepayTransactions.sepayId, p.id)).run();
  const manual = async (reason: "no_match" | "not_pending" | "underpaid" | "expired" | "overpaid", amount: number, orderId?: string) =>
    db
      .insert(schema.manualTransactions)
      .values({ id: newId(), sepayId: p.id, orderId: orderId ?? null, paymentCode: code, amount, reason, status: "open", createdAt: now })
      .run();

  if (p.transferType !== "in") {
    await finish("ignored");
    return { status: "ignored" };
  }

  const order = code ? await db.select().from(schema.orders).where(eq(schema.orders.paymentCode, code)).get() : undefined;
  if (order && order.status === "pending_payment" && now > order.expiresAt) await expireOrder(db, order, now);
  const fresh = order ? await db.select().from(schema.orders).where(eq(schema.orders.id, order.id)).get() : undefined;
  const decision = decideWebhook(p, fresh ?? null, now);

  if (decision.action === "ignore") {
    await finish("ignored");
    return { status: "ignored" };
  }
  if (decision.action === "manual") {
    await manual(decision.reason, p.transferAmount, fresh?.id);
    await finish(`manual:${decision.reason}`, fresh?.id);
    return { status: "manual", reason: decision.reason, orderId: fresh?.id };
  }

  // mark_paid: một câu UPDATE có điều kiện.
  let updated = false;
  for (let attempt = 0; attempt < 5 && !updated; attempt++) {
    try {
      const res = await db
        .update(schema.orders)
        .set({ status: "paid", paidAt: now, pickupCode: generatePickupCode(), amountReceived: p.transferAmount })
        .where(
          and(
            eq(schema.orders.id, fresh!.id),
            eq(schema.orders.status, "pending_payment"),
            gte(schema.orders.expiresAt, now),
            lte(schema.orders.amountDue, p.transferAmount),
          ),
        )
        .run();
      if (changes(res) === 0) break;
      updated = true;
    } catch (e) {
      if (!isUniqueError(e, "pickup_code")) throw e;
    }
  }
  if (!updated) {
    await manual("not_pending", p.transferAmount, fresh!.id);
    await finish("manual:not_pending", fresh!.id);
    return { status: "manual", reason: "not_pending", orderId: fresh!.id };
  }
  if (decision.overpaid > 0) await manual("overpaid", decision.overpaid, fresh!.id);
  await finish("paid", fresh!.id);
  return { status: "paid", orderId: fresh!.id, overpaid: decision.overpaid };
}

// ───────────── Xem đơn (BR-02, L-03) ─────────────
const orderView = {
  order: schema.orders,
  deal: {
    id: schema.deals.id,
    title: schema.deals.title,
    kind: schema.deals.kind,
    size: schema.deals.size,
    pickupStart: schema.deals.pickupStart,
    pickupEnd: schema.deals.pickupEnd,
    imageKey: schema.deals.imageKey,
  },
  // lat/lng: nút "Chỉ đường" ở trang chi tiết đơn.
  store: { id: schema.stores.id, name: schema.stores.name, address: schema.stores.address, phone: schema.stores.phone, lat: schema.stores.lat, lng: schema.stores.lng },
};

export type OrderView = { order: Order; deal: { id: string; title: string; kind: "combo" | "item"; size: "S" | "M" | "L" | null; pickupStart: number; pickupEnd: number; imageKey: string | null }; store: { id: string; name: string; address: string; phone: string; lat: number; lng: number } };

/** Khách chỉ xem được đơn của mình; đơn người khác ⇒ 404. Tự hết hạn "lười" nếu quá 15 phút. */
export async function getMyOrder(db: Db, actor: Actor | null, orderId: string, now: number): Promise<OrderView> {
  const a = requireActor(actor);
  const load = () =>
    db
      .select(orderView)
      .from(schema.orders)
      .innerJoin(schema.deals, eq(schema.deals.id, schema.orders.dealId))
      .innerJoin(schema.stores, eq(schema.stores.id, schema.orders.storeId))
      .where(and(eq(schema.orders.id, orderId), eq(schema.orders.userId, a.id)))
      .get();
  let row = await load();
  if (!row) throw notFound("Không tìm thấy đơn");
  if (row.order.status === "pending_payment" && now > row.order.expiresAt) {
    await expireOrder(db, row.order, now);
    row = (await load())!;
  }
  return row;
}

export async function listMyOrders(db: Db, actor: Actor | null): Promise<OrderView[]> {
  const a = requireActor(actor);
  return db
    .select(orderView)
    .from(schema.orders)
    .innerJoin(schema.deals, eq(schema.deals.id, schema.orders.dealId))
    .innerJoin(schema.stores, eq(schema.stores.id, schema.orders.storeId))
    .where(eq(schema.orders.userId, a.id))
    .orderBy(desc(schema.orders.createdAt))
    .limit(100)
    .all();
}

/**
 * Trang chủ – "Đơn sắp lấy": đơn đã thanh toán của chính khách, còn lấy được (BR-18: chưa quá giờ kết thúc + 30 phút),
 * khung lấy sớm nhất trước. Chưa đăng nhập / không phải khách ⇒ rỗng.
 */
export async function listUpcomingPickups(db: Db, actor: Actor | null, now: number, limit = 3): Promise<OrderView[]> {
  if (!actor || actor.role !== "customer") return [];
  return db
    .select(orderView)
    .from(schema.orders)
    .innerJoin(schema.deals, eq(schema.deals.id, schema.orders.dealId))
    .innerJoin(schema.stores, eq(schema.stores.id, schema.orders.storeId))
    .where(and(eq(schema.orders.userId, actor.id), eq(schema.orders.status, "paid"), gte(schema.deals.pickupEnd, pickupWindowFloor(now))))
    .orderBy(asc(schema.deals.pickupStart), asc(schema.orders.createdAt))
    .limit(limit)
    .all();
}

export async function listStoreOrders(db: Db, actor: Actor | null, storeId: string, sinceMs: number) {
  const store = await getMyStore(db, actor, storeId);
  return db
    .select({ ...orderView, customerName: schema.user.name })
    .from(schema.orders)
    .innerJoin(schema.deals, eq(schema.deals.id, schema.orders.dealId))
    .innerJoin(schema.stores, eq(schema.stores.id, schema.orders.storeId))
    .innerJoin(schema.user, eq(schema.user.id, schema.orders.userId))
    .where(
      and(
        eq(schema.orders.storeId, store.id),
        gte(schema.orders.createdAt, sinceMs),
        inArray(schema.orders.status, ["paid", "completed", "no_show", "refund_pending", "refunded"]),
      ),
    )
    .orderBy(desc(schema.orders.createdAt))
    .limit(200)
    .all();
}

// ───────────── Hủy đơn (BR-20, BR-21, BR-23) ─────────────
async function createRefund(
  db: Db,
  order: Order,
  reason: "customer_cancel" | "merchant_cancel",
  bank: { bankName: string; bankAccount: string; bankHolder: string } | null,
  now: number,
) {
  await db
    .insert(schema.refunds)
    .values({
      id: newId(),
      orderId: order.id,
      userId: order.userId,
      amount: cancelRefundAmount(order),
      reason,
      bankName: bank?.bankName ?? null,
      bankAccount: bank?.bankAccount ?? null,
      bankHolder: bank?.bankHolder ?? null,
      status: "pending",
      createdAt: now,
    })
    .run();
}

export async function customerCancelOrder(
  db: Db,
  actor: Actor | null,
  orderId: string,
  bank: { bankName: string; bankAccount: string; bankHolder: string },
  now: number,
): Promise<Order> {
  const view = await getMyOrder(db, actor, orderId, now);
  const { order, deal } = view;
  if (!canCustomerCancel(order, deal.pickupStart, now))
    throw conflict("Đơn chỉ tự hủy được khi còn ít nhất 60 phút trước giờ lấy hàng, hoặc trong 10 phút đầu sau khi thanh toán");
  const res = await db
    .update(schema.orders)
    .set({ status: "refund_pending", cancelledAt: now, cancelledBy: "customer" })
    .where(and(eq(schema.orders.id, order.id), eq(schema.orders.userId, order.userId), eq(schema.orders.status, "paid")))
    .run();
  if (changes(res) === 0) throw conflict("Trạng thái đơn vừa thay đổi");
  await releaseStockStmt(db, order.dealId, order.qty).run();
  await createRefund(db, order, "customer_cancel", bank, now);
  if (order.pointsUsed > 0) await returnRedeemedPoints(db, order.userId, order.id, now);
  return { ...order, status: "refund_pending" };
}

export async function merchantCancelOrder(db: Db, actor: Actor | null, orderId: string, now: number) {
  const order = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId)).get();
  if (!order) throw notFound("Không tìm thấy đơn");
  const store = await getMyStore(db, actor, order.storeId);
  if (!canMerchantCancel(order)) throw conflict("Chỉ hủy được đơn đã thanh toán, chưa lấy hàng");
  const res = await db
    .update(schema.orders)
    .set({ status: "refund_pending", cancelledAt: now, cancelledBy: "merchant" })
    .where(and(eq(schema.orders.id, order.id), eq(schema.orders.storeId, store.id), eq(schema.orders.status, "paid")))
    .run();
  if (changes(res) === 0) throw conflict("Trạng thái đơn vừa thay đổi");
  await db.update(schema.stores).set({ cancelCount: sql`${schema.stores.cancelCount} + 1` }).where(eq(schema.stores.id, store.id)).run();
  await createRefund(db, order, "merchant_cancel", null, now);
  if (order.pointsUsed > 0) await returnRedeemedPoints(db, order.userId, order.id, now);
  return order;
}

// ───────────── Lấy hàng (BR-17, BR-18, BR-27, BR-28) ─────────────
export async function confirmPickup(db: Db, actor: Actor | null, storeId: string, rawCode: string, now: number, settings: Settings) {
  const store = await getMyStore(db, actor, storeId);
  const code = normalizePickupCode(rawCode);
  const row = await db
    .select({ order: schema.orders, pickupStart: schema.deals.pickupStart, pickupEnd: schema.deals.pickupEnd, title: schema.deals.title })
    .from(schema.orders)
    .innerJoin(schema.deals, eq(schema.deals.id, schema.orders.dealId))
    .where(and(eq(schema.orders.storeId, store.id), eq(schema.orders.pickupCode, code), eq(schema.orders.status, "paid")))
    .get();
  // Mã của quán khác / sai mã: không lộ thông tin đơn.
  if (!row) throw notFound("Không tìm thấy đơn");
  if (!canConfirmPickup(now, row.pickupStart, row.pickupEnd))
    throw conflict("Chưa đến giờ lấy hàng hoặc đã quá giờ lấy hàng của đơn này");
  const res = await db
    .update(schema.orders)
    .set({ status: "completed", completedAt: now })
    .where(and(eq(schema.orders.id, row.order.id), eq(schema.orders.storeId, store.id), eq(schema.orders.status, "paid")))
    .run();
  if (changes(res) === 0) throw conflict("Đơn vừa được xác nhận");
  const paidAmount = row.order.amountReceived != null ? Math.min(row.order.amountReceived, row.order.amountDue) : row.order.amountDue;
  const points = earnsPoints("completed") ? pointsEarned(paidAmount, settings) : 0;
  await awardOrderPoints(db, row.order.userId, row.order.id, points, now);
  await rewardReferrerIfFirstOrder(db, row.order.userId, row.order.id, now, settings);
  return { orderId: row.order.id, title: row.title, qty: row.order.qty, points };
}

// ───────────── Cron: no-show (BR-19), nhắc lấy hàng ─────────────
export async function sweepNoShows(db: Db, now: number): Promise<number> {
  const res = await db
    .update(schema.orders)
    .set({ status: "no_show", noShowAt: now })
    .where(
      and(
        eq(schema.orders.status, "paid"),
        inArray(
          schema.orders.dealId,
          db.select({ id: schema.deals.id }).from(schema.deals).where(lt(schema.deals.pickupEnd, now - PICKUP_GRACE)),
        ),
      ),
    )
    .run();
  return changes(res);
}

/** Đơn cần nhắc: paid, chưa nhắc, giờ bắt đầu trong 30 phút tới, và đã thanh toán trước mốc nhắc. */
export async function claimReminders(db: Db, now: number) {
  const rows = await db
    .select({ ...orderView, email: schema.user.email })
    .from(schema.orders)
    .innerJoin(schema.deals, eq(schema.deals.id, schema.orders.dealId))
    .innerJoin(schema.stores, eq(schema.stores.id, schema.orders.storeId))
    .innerJoin(schema.user, eq(schema.user.id, schema.orders.userId))
    .where(
      and(
        eq(schema.orders.status, "paid"),
        isNull(schema.orders.reminderSentAt),
        gte(schema.deals.pickupStart, now),
        lte(schema.deals.pickupStart, now + 30 * MINUTE),
        sql`${schema.orders.paidAt} <= ${schema.deals.pickupStart} - ${30 * MINUTE}`,
      ),
    )
    .limit(200)
    .all();
  const claimed: typeof rows = [];
  for (const r of rows) {
    const res = await db
      .update(schema.orders)
      .set({ reminderSentAt: now })
      .where(and(eq(schema.orders.id, r.order.id), isNull(schema.orders.reminderSentAt)))
      .run();
    if (changes(res) > 0) claimed.push(r);
  }
  return claimed;
}

/** Thông tin để gửi email cho một đơn (dùng ở server, không trả cho client). */
export async function orderEmailInfo(db: Db, orderId: string) {
  return db
    .select({ ...orderView, email: schema.user.email })
    .from(schema.orders)
    .innerJoin(schema.deals, eq(schema.deals.id, schema.orders.dealId))
    .innerJoin(schema.stores, eq(schema.stores.id, schema.orders.storeId))
    .innerJoin(schema.user, eq(schema.user.id, schema.orders.userId))
    .where(eq(schema.orders.id, orderId))
    .get();
}

// ───────────── Admin ─────────────
export async function adminListOrders(db: Db, actor: Actor | null, status?: Order["status"]) {
  requireRole(actor, "admin");
  const q = db
    .select({ ...orderView, customerEmail: schema.user.email })
    .from(schema.orders)
    .innerJoin(schema.deals, eq(schema.deals.id, schema.orders.dealId))
    .innerJoin(schema.stores, eq(schema.stores.id, schema.orders.storeId))
    .innerJoin(schema.user, eq(schema.user.id, schema.orders.userId));
  return (status ? q.where(eq(schema.orders.status, status)) : q).orderBy(desc(schema.orders.createdAt)).limit(200).all();
}

export { orderCutoff };

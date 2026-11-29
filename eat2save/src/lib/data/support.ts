// Khiếu nại (BR-22, BR-35), hoàn tiền (BR-23), đánh giá (BR-30), giao dịch xử lý tay (BR-15, BR-34).
import { and, asc, avg, count, desc, eq, inArray } from "drizzle-orm";
import { schema, type Db } from "../../db/client";
import { canComplain, checkRefundAmount, complaintSlaDeadline, merchantDeduction, type Fault } from "../rules/complaint";
import { splitOrder } from "../rules/payout";
import { canReview } from "../rules/review";
import { badRequest, changes, conflict, newId, notFound, requireActor, requireRole, type Actor } from "./common";
import { clawbackOrderPoints, returnRedeemedPoints } from "./points";
import { getMyStore } from "./stores";

type Bank = { bankName: string; bankAccount: string; bankHolder: string };

// ───── Khiếu nại ─────
export async function createComplaint(
  db: Db,
  actor: Actor | null,
  orderId: string,
  input: { reason: string; photoKeys: string[] } & Bank,
  now: number,
) {
  const a = requireActor(actor);
  const order = await db
    .select()
    .from(schema.orders)
    .where(and(eq(schema.orders.id, orderId), eq(schema.orders.userId, a.id)))
    .get();
  if (!order) throw notFound("Không tìm thấy đơn");
  const existing = await db.select({ id: schema.complaints.id }).from(schema.complaints).where(eq(schema.complaints.orderId, order.id)).get();
  const check = canComplain(order, !!existing, input.photoKeys.length, now);
  if (!check.ok) throw badRequest(check.message);
  const id = newId();
  try {
    await db
      .insert(schema.complaints)
      .values({
        id,
        orderId: order.id,
        userId: a.id,
        storeId: order.storeId,
        reason: input.reason,
        photoKeys: JSON.stringify(input.photoKeys),
        status: "open",
        createdAt: now,
      })
      .run();
  } catch {
    throw conflict("Đơn này đã có khiếu nại");
  }
  // Lưu sẵn thông tin nhận tiền (BR-23: khách nhập STK lúc yêu cầu).
  await db
    .insert(schema.refunds)
    .values({
      id: newId(),
      orderId: order.id,
      userId: a.id,
      amount: 0,
      reason: "complaint",
      bankName: input.bankName,
      bankAccount: input.bankAccount,
      bankHolder: input.bankHolder,
      status: "pending",
      createdAt: now,
    })
    .onConflictDoNothing()
    .run();
  return { id, slaDeadline: complaintSlaDeadline(now) };
}

export async function myComplaint(db: Db, actor: Actor | null, orderId: string) {
  const a = requireActor(actor);
  return (
    (await db
      .select()
      .from(schema.complaints)
      .where(and(eq(schema.complaints.orderId, orderId), eq(schema.complaints.userId, a.id)))
      .get()) ?? null
  );
}

export async function adminListComplaints(db: Db, actor: Actor | null) {
  requireRole(actor, "admin");
  return db
    .select({
      complaint: schema.complaints,
      order: schema.orders,
      storeName: schema.stores.name,
      dealTitle: schema.deals.title,
      customerEmail: schema.user.email,
    })
    .from(schema.complaints)
    .innerJoin(schema.orders, eq(schema.orders.id, schema.complaints.orderId))
    .innerJoin(schema.stores, eq(schema.stores.id, schema.complaints.storeId))
    .innerJoin(schema.deals, eq(schema.deals.id, schema.orders.dealId))
    .innerJoin(schema.user, eq(schema.user.id, schema.complaints.userId))
    .orderBy(asc(schema.complaints.status), asc(schema.complaints.createdAt))
    .limit(200)
    .all();
}

/**
 * BR-22 + BR-35: admin chấp nhận (hoàn toàn bộ/một phần, chọn bên lỗi) hoặc từ chối.
 * Lỗi quán ⇒ khoản trừ vào tiền trả quán (kỳ chưa trả, hoặc kỳ sau nếu đã trả).
 * Đơn vẫn giữ trạng thái completed (quán đã bán), khoản hoàn theo dõi ở bảng refunds.
 */
export async function adminResolveComplaint(
  db: Db,
  actor: Actor | null,
  complaintId: string,
  input: { accept: true; refundAmount: number; fault: Fault; note: string } | { accept: false; note: string },
  now: number,
) {
  requireRole(actor, "admin");
  const c = await db.select().from(schema.complaints).where(eq(schema.complaints.id, complaintId)).get();
  if (!c) throw notFound("Không tìm thấy khiếu nại");
  if (c.status !== "open") throw conflict("Khiếu nại đã được xử lý");
  const order = (await db.select().from(schema.orders).where(eq(schema.orders.id, c.orderId)).get())!;

  if (!input.accept) {
    const res = await db
      .update(schema.complaints)
      .set({ status: "rejected", adminNote: input.note, resolvedAt: now })
      .where(and(eq(schema.complaints.id, c.id), eq(schema.complaints.status, "open")))
      .run();
    if (changes(res) === 0) throw conflict("Khiếu nại đã được xử lý");
    await db.delete(schema.refunds).where(and(eq(schema.refunds.orderId, order.id), eq(schema.refunds.reason, "complaint"), eq(schema.refunds.amount, 0))).run();
    return { order, accepted: false as const, amount: 0 };
  }

  const paid = order.amountReceived != null ? Math.min(order.amountReceived, order.amountDue) : order.amountDue;
  if (!checkRefundAmount(input.refundAmount, paid)) throw badRequest(`Số tiền hoàn phải từ 1đ đến số khách đã trả`);
  const res = await db
    .update(schema.complaints)
    .set({ status: "accepted", refundAmount: input.refundAmount, fault: input.fault, adminNote: input.note, resolvedAt: now })
    .where(and(eq(schema.complaints.id, c.id), eq(schema.complaints.status, "open")))
    .run();
  if (changes(res) === 0) throw conflict("Khiếu nại đã được xử lý");

  await db
    .update(schema.refunds)
    .set({ amount: input.refundAmount })
    .where(and(eq(schema.refunds.orderId, order.id), eq(schema.refunds.reason, "complaint")))
    .run();

  const net = splitOrder(order.subtotal, order.commissionBps, order.feeBps, order.taxBps).net;
  const deduction = merchantDeduction(input.fault, input.refundAmount, net);
  if (deduction > 0) {
    // Khoản trừ chưa gắn kỳ ⇒ được tính vào kỳ đối soát tạo tiếp theo của quán
    // (kỳ chứa đơn nếu chưa tạo, hoặc kỳ kế tiếp nếu kỳ đó đã tạo/đã chuyển tiền).
    await db
      .insert(schema.payoutAdjustments)
      .values({ id: newId(), storeId: order.storeId, orderId: order.id, amount: deduction, reason: "complaint", periodId: null, createdAt: now })
      .run();
  }
  // BR-29: trừ lại điểm do đơn tạo ra; BR-23: trả lại điểm đã dùng.
  await clawbackOrderPoints(db, order.id, now);
  if (order.pointsUsed > 0) await returnRedeemedPoints(db, order.userId, order.id, now);
  return { order, accepted: true as const, amount: input.refundAmount };
}

// ───── Hoàn tiền ─────
export async function myRefund(db: Db, actor: Actor | null, orderId: string) {
  const a = requireActor(actor);
  return (
    (await db
      .select()
      .from(schema.refunds)
      .where(and(eq(schema.refunds.orderId, orderId), eq(schema.refunds.userId, a.id)))
      .get()) ?? null
  );
}

/** Khách nhập STK nhận tiền hoàn (khi quán hủy đơn). */
export async function setRefundBank(db: Db, actor: Actor | null, orderId: string, bank: Bank) {
  const a = requireActor(actor);
  const res = await db
    .update(schema.refunds)
    .set(bank)
    .where(and(eq(schema.refunds.orderId, orderId), eq(schema.refunds.userId, a.id), eq(schema.refunds.status, "pending")))
    .run();
  if (changes(res) === 0) throw notFound("Không tìm thấy yêu cầu hoàn tiền");
}

export async function adminListRefunds(db: Db, actor: Actor | null) {
  requireRole(actor, "admin");
  return db
    .select({ refund: schema.refunds, paymentCode: schema.orders.paymentCode, customerEmail: schema.user.email, complaintStatus: schema.complaints.status })
    .from(schema.refunds)
    .innerJoin(schema.orders, eq(schema.orders.id, schema.refunds.orderId))
    .innerJoin(schema.user, eq(schema.user.id, schema.refunds.userId))
    .leftJoin(schema.complaints, eq(schema.complaints.orderId, schema.refunds.orderId))
    .orderBy(asc(schema.refunds.status), desc(schema.refunds.createdAt))
    .limit(200)
    .all();
}

/** BR-23: admin chuyển tay rồi bấm "Đã hoàn" kèm mã giao dịch ⇒ refunded. */
export async function adminMarkRefunded(db: Db, actor: Actor | null, refundId: string, txRef: string, now: number) {
  requireRole(actor, "admin");
  const refund = await db.select().from(schema.refunds).where(eq(schema.refunds.id, refundId)).get();
  if (!refund) throw notFound("Không tìm thấy yêu cầu hoàn tiền");
  if (refund.amount <= 0) throw conflict("Khiếu nại chưa được chấp nhận");
  if (!refund.bankAccount) throw conflict("Khách chưa nhập số tài khoản nhận tiền");
  const res = await db
    .update(schema.refunds)
    .set({ status: "refunded", txRef, refundedAt: now })
    .where(and(eq(schema.refunds.id, refund.id), eq(schema.refunds.status, "pending")))
    .run();
  if (changes(res) === 0) throw conflict("Yêu cầu đã được xử lý");
  await db
    .update(schema.orders)
    .set({ status: "refunded" })
    .where(and(eq(schema.orders.id, refund.orderId), eq(schema.orders.status, "refund_pending")))
    .run();
  return refund;
}

// ───── Đánh giá ─────
export async function createReview(db: Db, actor: Actor | null, orderId: string, input: { rating: number; comment: string }, now: number) {
  const a = requireActor(actor);
  const order = await db.select().from(schema.orders).where(and(eq(schema.orders.id, orderId), eq(schema.orders.userId, a.id))).get();
  if (!order) throw notFound("Không tìm thấy đơn");
  const existing = await db.select({ id: schema.reviews.id }).from(schema.reviews).where(eq(schema.reviews.orderId, order.id)).get();
  if (!canReview(order, !!existing, now)) throw badRequest("Chỉ đánh giá được đơn đã lấy hàng, mỗi đơn 1 lần, trong 7 ngày");
  try {
    await db
      .insert(schema.reviews)
      .values({ id: newId(), orderId: order.id, userId: a.id, storeId: order.storeId, rating: input.rating, comment: input.comment, createdAt: now })
      .run();
  } catch {
    throw conflict("Đơn này đã được đánh giá");
  }
}

export async function myReview(db: Db, actor: Actor | null, orderId: string) {
  const a = requireActor(actor);
  return (await db.select().from(schema.reviews).where(and(eq(schema.reviews.orderId, orderId), eq(schema.reviews.userId, a.id))).get()) ?? null;
}

export async function storeRatings(db: Db, storeIds: string[]) {
  if (storeIds.length === 0) return new Map<string, { avg: number; count: number }>();
  const rows = await db
    .select({ storeId: schema.reviews.storeId, avg: avg(schema.reviews.rating), n: count() })
    .from(schema.reviews)
    .where(inArray(schema.reviews.storeId, storeIds))
    .groupBy(schema.reviews.storeId)
    .all();
  return new Map(rows.map((r) => [r.storeId, { avg: Math.round(Number(r.avg) * 10) / 10, count: r.n }]));
}

export async function storeReviews(db: Db, storeId: string) {
  return db
    .select({ rating: schema.reviews.rating, comment: schema.reviews.comment, createdAt: schema.reviews.createdAt, name: schema.user.name })
    .from(schema.reviews)
    .innerJoin(schema.user, eq(schema.user.id, schema.reviews.userId))
    .where(eq(schema.reviews.storeId, storeId))
    .orderBy(desc(schema.reviews.createdAt))
    .limit(20)
    .all();
}

export async function myStoreReviews(db: Db, actor: Actor | null, storeId: string) {
  const store = await getMyStore(db, actor, storeId);
  return storeReviews(db, store.id);
}

// ───── Giao dịch cần xử lý tay ─────
export async function adminListManual(db: Db, actor: Actor | null) {
  requireRole(actor, "admin");
  return db.select().from(schema.manualTransactions).orderBy(asc(schema.manualTransactions.status), desc(schema.manualTransactions.createdAt)).limit(200).all();
}

export async function adminResolveManual(db: Db, actor: Actor | null, id: string, note: string, now: number) {
  requireRole(actor, "admin");
  const res = await db
    .update(schema.manualTransactions)
    .set({ status: "resolved", note, resolvedAt: now })
    .where(and(eq(schema.manualTransactions.id, id), eq(schema.manualTransactions.status, "open")))
    .run();
  if (changes(res) === 0) throw conflict("Giao dịch đã được xử lý hoặc không tồn tại");
}

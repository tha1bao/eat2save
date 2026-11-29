// Đối soát trả tiền quán (BR-24, BR-25, BR-35) và thống kê.
import { and, count, countDistinct, desc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { schema, type Db } from "../../db/client";
import { payoutPeriodFor, settlePeriod, splitOrder } from "../rules/payout";
import type { Settings } from "../rules/settings";
import { DAY } from "../rules/time";
import { badRequest, changes, conflict, newId, notFound, requireRole, type Actor } from "./common";
import { getMyStore } from "./stores";

const settledAt = sql<number>`COALESCE(${schema.orders.completedAt}, ${schema.orders.noShowAt})`;

function sumSplits(rows: { subtotal: number; commissionBps: number; feeBps: number; taxBps: number }[]) {
  const t = { gross: 0, commission: 0, paymentFee: 0, tax: 0, net: 0, nets: [] as number[] };
  for (const r of rows) {
    const s = splitOrder(r.subtotal, r.commissionBps, r.feeBps, r.taxBps);
    t.gross += s.gross;
    t.commission += s.commission;
    t.paymentFee += s.paymentFee;
    t.tax += s.tax;
    t.net += s.net;
    t.nets.push(s.net);
  }
  return t;
}

/** BR-25: tạo kỳ đối soát cho một quán (kỳ đã kết thúc). Một đơn chỉ thuộc một kỳ. */
export async function adminCreatePayout(db: Db, actor: Actor | null, storeId: string, at: number, now: number, settings: Settings) {
  requireRole(actor, "admin");
  const store = await db.select().from(schema.stores).where(eq(schema.stores.id, storeId)).get();
  if (!store) throw notFound("Không tìm thấy quán");
  const period = payoutPeriodFor(at, settings.payoutCycle);
  if (period.end > now) throw badRequest("Kỳ này chưa kết thúc");
  const exists = await db
    .select({ id: schema.payoutPeriods.id })
    .from(schema.payoutPeriods)
    .where(and(eq(schema.payoutPeriods.storeId, store.id), eq(schema.payoutPeriods.periodStart, period.start)))
    .get();
  if (exists) throw conflict("Kỳ đối soát này đã được tạo");

  const orders = await db
    .select()
    .from(schema.orders)
    .where(
      and(
        eq(schema.orders.storeId, store.id),
        inArray(schema.orders.status, ["completed", "no_show"]),
        isNull(schema.orders.payoutPeriodId),
        lt(settledAt, period.end),
      ),
    )
    .all();
  const adjustments = await db
    .select()
    .from(schema.payoutAdjustments)
    .where(and(eq(schema.payoutAdjustments.storeId, store.id), isNull(schema.payoutAdjustments.periodId), lt(schema.payoutAdjustments.createdAt, period.end)))
    .all();
  const totals = sumSplits(orders);
  const deductions = adjustments.reduce((a, b) => a + b.amount, 0);
  const { payable, carryOver } = settlePeriod(totals.nets, adjustments.map((a) => a.amount));
  const id = newId();

  const stmts = [
    db.insert(schema.payoutPeriods).values({
      id,
      storeId: store.id,
      periodStart: period.start,
      periodEnd: period.end,
      orderCount: orders.length,
      gross: totals.gross,
      commission: totals.commission,
      paymentFee: totals.paymentFee,
      tax: totals.tax,
      deductions,
      payable,
      carryOver,
      status: "draft",
      createdAt: now,
    }),
    ...(orders.length
      ? [db.update(schema.orders).set({ payoutPeriodId: id }).where(and(inArray(schema.orders.id, orders.map((o) => o.id)), isNull(schema.orders.payoutPeriodId)))]
      : []),
    ...(adjustments.length
      ? [db.update(schema.payoutAdjustments).set({ periodId: id }).where(and(inArray(schema.payoutAdjustments.id, adjustments.map((a) => a.id)), isNull(schema.payoutAdjustments.periodId)))]
      : []),
    ...(carryOver > 0
      ? [db.insert(schema.payoutAdjustments).values({ id: newId(), storeId: store.id, orderId: null, amount: carryOver, reason: "carry_over" as const, periodId: null, createdAt: period.end })]
      : []),
  ];
  await db.batch(stmts as [ (typeof stmts)[number], ...(typeof stmts)[number][] ]);
  return { id, payable, carryOver, orderCount: orders.length };
}

export async function adminMarkPayoutPaid(db: Db, actor: Actor | null, id: string, txRef: string, now: number) {
  requireRole(actor, "admin");
  const res = await db
    .update(schema.payoutPeriods)
    .set({ status: "paid", txRef, paidAt: now })
    .where(and(eq(schema.payoutPeriods.id, id), eq(schema.payoutPeriods.status, "draft")))
    .run();
  if (changes(res) === 0) throw conflict("Kỳ đã được đánh dấu chuyển tiền hoặc không tồn tại");
}

export async function adminListPayouts(db: Db, actor: Actor | null) {
  requireRole(actor, "admin");
  return db
    .select({ period: schema.payoutPeriods, storeName: schema.stores.name, bankName: schema.stores.bankName, bankAccount: schema.stores.bankAccount, bankHolder: schema.stores.bankHolder })
    .from(schema.payoutPeriods)
    .innerJoin(schema.stores, eq(schema.stores.id, schema.payoutPeriods.storeId))
    .orderBy(desc(schema.payoutPeriods.periodStart))
    .limit(200)
    .all();
}

/** Doanh thu & đối soát của một quán (chỉ chủ quán). */
export async function merchantRevenue(db: Db, actor: Actor | null, storeId: string) {
  const store = await getMyStore(db, actor, storeId);
  const settled = await db
    .select()
    .from(schema.orders)
    .where(and(eq(schema.orders.storeId, store.id), inArray(schema.orders.status, ["completed", "no_show"])))
    .all();
  const all = sumSplits(settled);
  const unpaid = sumSplits(settled.filter((o) => !o.payoutPeriodId));
  const periods = await db.select().from(schema.payoutPeriods).where(eq(schema.payoutPeriods.storeId, store.id)).orderBy(desc(schema.payoutPeriods.periodStart)).all();
  const pendingDeductions = await db
    .select({ total: sql<number>`COALESCE(SUM(${schema.payoutAdjustments.amount}), 0)` })
    .from(schema.payoutAdjustments)
    .where(and(eq(schema.payoutAdjustments.storeId, store.id), isNull(schema.payoutAdjustments.periodId)))
    .get();
  return {
    store,
    orderCount: settled.length,
    completed: settled.filter((o) => o.status === "completed").length,
    noShow: settled.filter((o) => o.status === "no_show").length,
    totals: all,
    unpaidNet: unpaid.net,
    pendingDeductions: Number(pendingDeductions?.total ?? 0),
    periods,
  };
}

/** Thống kê admin: GMV, doanh thu E2S, chi phí khuyến mãi, số đơn, khách hoạt động (30 ngày). */
export async function adminStats(db: Db, actor: Actor | null, now: number) {
  requireRole(actor, "admin");
  const settled = await db
    .select({ subtotal: schema.orders.subtotal, commissionBps: schema.orders.commissionBps, feeBps: schema.orders.feeBps, taxBps: schema.orders.taxBps, voucher: schema.orders.voucherAmount, points: schema.orders.pointsDiscount })
    .from(schema.orders)
    .where(inArray(schema.orders.status, ["completed", "no_show"]))
    .all();
  const t = sumSplits(settled);
  const promo = settled.reduce((a, o) => a + o.voucher + o.points, 0);
  const byStatus = await db.select({ status: schema.orders.status, n: count() }).from(schema.orders).groupBy(schema.orders.status).all();
  const active = await db
    .select({ n: countDistinct(schema.orders.userId) })
    .from(schema.orders)
    .where(and(gte(schema.orders.paidAt, now - 30 * DAY)))
    .get();
  const stores = await db.select({ status: schema.stores.status, n: count() }).from(schema.stores).groupBy(schema.stores.status).all();
  return {
    gmv: t.gross,
    commission: t.commission,
    paymentFee: t.paymentFee,
    promoCost: promo,
    e2sNet: t.commission - promo,
    byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r.n])),
    activeCustomers30d: active?.n ?? 0,
    stores: Object.fromEntries(stores.map((r) => [r.status, r.n])),
  };
}

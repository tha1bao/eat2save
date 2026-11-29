import { and, desc, eq, gte, inArray, isNotNull, isNull, sql, count } from "drizzle-orm";
import { schema, type Db } from "../../db/client";
import { arePointsExpired, clawbackAmount, EARNING_KINDS, pointsExpireAt, type LedgerKind } from "../rules/points";
import { checkReferral, referralRewardFor } from "../rules/referral";
import type { Settings } from "../rules/settings";
import { vnMonthStart } from "../rules/time";
import { badRequest, changes, newId, requireActor, type Actor } from "./common";

export async function pointsBalance(db: Db, userId: string): Promise<number> {
  const row = await db
    .select({ total: sql<number>`COALESCE(SUM(${schema.pointsLedger.delta}), 0)` })
    .from(schema.pointsLedger)
    .where(eq(schema.pointsLedger.userId, userId))
    .get();
  return Number(row?.total ?? 0);
}

export async function lastEarnAt(db: Db, userId: string): Promise<number | null> {
  const row = await db
    .select({ at: sql<number | null>`MAX(${schema.pointsLedger.createdAt})` })
    .from(schema.pointsLedger)
    .where(and(eq(schema.pointsLedger.userId, userId), inArray(schema.pointsLedger.kind, EARNING_KINDS)))
    .get();
  return row?.at == null ? null : Number(row.at);
}

/** Câu INSERT bút toán điểm (dùng trong batch). */
export function ledgerInsert(db: Db, userId: string, delta: number, kind: LedgerKind, now: number, orderId?: string, note = "") {
  return db.insert(schema.pointsLedger).values({ id: newId(), userId, delta, kind, orderId: orderId ?? null, note, createdAt: now });
}

/**
 * Câu INSERT đổi điểm có điều kiện số dư đủ (nguyên tử trong một câu lệnh):
 * chỉ ghi khi SUM(delta) hiện tại ≥ số điểm dùng.
 */
export function redeemInsertStmt(db: Db, userId: string, points: number, orderId: string, now: number) {
  return db.run(sql`
    INSERT INTO points_ledger (id, user_id, delta, kind, order_id, note, created_at)
    SELECT ${newId()}, ${userId}, ${-points}, 'redeem', ${orderId}, '', ${now}
    WHERE (SELECT COALESCE(SUM(delta), 0) FROM points_ledger WHERE user_id = ${userId}) >= ${points}
  `);
}

/** Trả lại điểm đã dùng cho đơn (hết hạn / hủy / hoàn) — chỉ một lần mỗi đơn. */
export async function returnRedeemedPoints(db: Db, userId: string, orderId: string, now: number): Promise<number> {
  const used = await db
    .select({ total: sql<number>`COALESCE(SUM(${schema.pointsLedger.delta}), 0)` })
    .from(schema.pointsLedger)
    .where(
      and(
        eq(schema.pointsLedger.orderId, orderId),
        eq(schema.pointsLedger.userId, userId),
        inArray(schema.pointsLedger.kind, ["redeem", "return"]),
      ),
    )
    .get();
  const outstanding = -Number(used?.total ?? 0);
  if (outstanding <= 0) return 0;
  await ledgerInsert(db, userId, outstanding, "return", now, orderId, "Trả lại điểm đã dùng").run();
  return outstanding;
}

/** BR-27: cộng điểm khi completed (một lần mỗi đơn). */
export async function awardOrderPoints(db: Db, userId: string, orderId: string, points: number, now: number) {
  if (points <= 0) return 0;
  const res = await db
    .update(schema.orders)
    .set({ pointsEarned: points })
    .where(and(eq(schema.orders.id, orderId), eq(schema.orders.pointsEarned, 0)))
    .run();
  if (changes(res) === 0) return 0;
  await ledgerInsert(db, userId, points, "earn", now, orderId, "Tích điểm đơn hàng").run();
  return points;
}

/** BR-29: trừ lại điểm do đơn tạo ra khi đơn bị hoàn tiền; số dư không âm. */
export async function clawbackOrderPoints(db: Db, orderId: string, now: number): Promise<void> {
  const earned = await db
    .select()
    .from(schema.pointsLedger)
    .where(and(eq(schema.pointsLedger.orderId, orderId), inArray(schema.pointsLedger.kind, ["earn", "referral"])))
    .all();
  const already = await db
    .select({ id: schema.pointsLedger.id })
    .from(schema.pointsLedger)
    .where(and(eq(schema.pointsLedger.orderId, orderId), eq(schema.pointsLedger.kind, "clawback")))
    .get();
  if (already) return; // mỗi đơn chỉ thu hồi một lần
  const byUser = new Map<string, number>();
  for (const e of earned) byUser.set(e.userId, (byUser.get(e.userId) ?? 0) + e.delta);
  for (const [userId, toRevoke] of byUser) {
    if (toRevoke <= 0) continue;
    const take = clawbackAmount(await pointsBalance(db, userId), toRevoke);
    // Luôn ghi một bút toán (kể cả 0) để đánh dấu đã thu hồi; chỉ trừ thật phần có trong số dư.
    const note = take < toRevoke ? `Trừ lại điểm do hoàn tiền (bỏ qua ${toRevoke - take} điểm vì số dư không đủ)` : "Trừ lại điểm do hoàn tiền";
    await ledgerInsert(db, userId, -take, "clawback", now, orderId, note).run();
  }
}

/** BR-27: hết hạn toàn bộ số dư nếu N tháng không có lần tích điểm. */
export async function expireStalePoints(db: Db, now: number, settings: Settings): Promise<number> {
  const rows = await db
    .select({
      userId: schema.pointsLedger.userId,
      balance: sql<number>`SUM(${schema.pointsLedger.delta})`,
      lastEarn: sql<number | null>`MAX(CASE WHEN ${schema.pointsLedger.kind} IN ('earn','referral') THEN ${schema.pointsLedger.createdAt} END)`,
    })
    .from(schema.pointsLedger)
    .groupBy(schema.pointsLedger.userId)
    .all();
  let expired = 0;
  for (const r of rows) {
    const balance = Number(r.balance);
    if (balance > 0 && arePointsExpired(r.lastEarn == null ? null : Number(r.lastEarn), now, settings)) {
      await ledgerInsert(db, r.userId, -balance, "expire", now, undefined, "Điểm hết hạn").run();
      expired++;
    }
  }
  return expired;
}

export async function myWallet(db: Db, actor: Actor | null, settings: Settings) {
  const a = requireActor(actor);
  const [balance, last, history, me, referred] = await Promise.all([
    pointsBalance(db, a.id),
    lastEarnAt(db, a.id),
    db.select().from(schema.pointsLedger).where(eq(schema.pointsLedger.userId, a.id)).orderBy(desc(schema.pointsLedger.createdAt)).limit(50).all(),
    db.select({ referralCode: schema.user.referralCode, referredBy: schema.user.referredBy }).from(schema.user).where(eq(schema.user.id, a.id)).get(),
    db.select({ n: count() }).from(schema.referrals).where(and(eq(schema.referrals.referrerId, a.id), isNotNull(schema.referrals.rewardedAt))).get(),
  ]);
  return {
    balance,
    expiresAt: last != null && balance > 0 ? pointsExpireAt(last, settings) : null,
    history: history.filter((h) => h.delta !== 0),
    referralCode: me?.referralCode ?? null,
    referredBy: me?.referredBy ?? null,
    successfulReferrals: referred?.n ?? 0,
  };
}

// ───── Giới thiệu bạn (BR-28) ─────

/** Người mới nhập mã giới thiệu (chỉ khi chưa có đơn paid nào). */
export async function applyReferralCode(db: Db, actor: Actor | null, code: string, now: number) {
  const a = requireActor(actor);
  if (a.role !== "customer") throw badRequest("Chỉ tài khoản khách dùng được mã giới thiệu");
  const referrer = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.referralCode, code)).get();
  const existing = await db.select({ id: schema.referrals.id }).from(schema.referrals).where(eq(schema.referrals.refereeId, a.id)).get();
  const check = checkReferral(referrer?.id ?? null, a.id, !!existing);
  if (!check.ok) throw badRequest(check.message);
  const paid = await db
    .select({ n: count() })
    .from(schema.orders)
    .where(and(eq(schema.orders.userId, a.id), isNotNull(schema.orders.paidAt)))
    .get();
  if ((paid?.n ?? 0) > 0) throw badRequest("Chỉ nhập mã giới thiệu trước đơn đầu tiên");
  try {
    await db.batch([
      db.insert(schema.referrals).values({ id: newId(), referrerId: referrer!.id, refereeId: a.id, createdAt: now }),
      db.update(schema.user).set({ referredBy: referrer!.id }).where(and(eq(schema.user.id, a.id), isNull(schema.user.referredBy))),
    ]);
  } catch {
    throw badRequest("Tài khoản đã được giới thiệu trước đó");
  }
}

/** Khi người mới có đơn completed đầu tiên ⇒ thưởng người giới thiệu (tối đa N lượt/tháng). */
export async function rewardReferrerIfFirstOrder(db: Db, refereeId: string, orderId: string, now: number, settings: Settings) {
  const ref = await db
    .select()
    .from(schema.referrals)
    .where(and(eq(schema.referrals.refereeId, refereeId), isNull(schema.referrals.rewardedAt)))
    .get();
  if (!ref) return 0;
  const done = await db
    .select({ n: count() })
    .from(schema.orders)
    .where(and(eq(schema.orders.userId, refereeId), eq(schema.orders.status, "completed")))
    .get();
  if ((done?.n ?? 0) !== 1) return 0; // chỉ đơn completed đầu tiên
  const monthCount = await db
    .select({ n: count() })
    .from(schema.referrals)
    .where(
      and(
        eq(schema.referrals.referrerId, ref.referrerId),
        gte(schema.referrals.rewardedAt, vnMonthStart(now)),
        sql`${schema.referrals.rewardPoints} > 0`,
      ),
    )
    .get();
  const reward = referralRewardFor(monthCount?.n ?? 0, settings);
  const res = await db
    .update(schema.referrals)
    .set({ rewardedAt: now, rewardPoints: reward, orderId })
    .where(and(eq(schema.referrals.id, ref.id), isNull(schema.referrals.rewardedAt)))
    .run();
  if (changes(res) === 0 || reward === 0) return 0;
  await ledgerInsert(db, ref.referrerId, reward, "referral", now, orderId, "Thưởng giới thiệu bạn").run();
  return reward;
}

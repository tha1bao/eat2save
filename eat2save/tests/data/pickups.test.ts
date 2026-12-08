import { describe, expect, it } from "vitest";
import type { Db } from "../../src/db/client";
import type { Actor } from "../../src/lib/data/common";
import { confirmPickup, createOrder, listUpcomingPickups, processSepayWebhook } from "../../src/lib/data/orders";
import { DEFAULT_SETTINGS as S } from "../../src/lib/rules/settings";
import { at, makeDeal, makeStore, makeUser, setupDb } from "../helpers/fixtures";

let tx = 0;
async function order(db: Db, customer: Actor, dealId: string, pay = true) {
  const o = await createOrder(db, customer, { dealId, qty: 1, usePoints: 0 }, at(12), S);
  if (pay) {
    const r = await processSepayWebhook(db, { id: ++tx, transferType: "in", transferAmount: o.amountDue, code: o.paymentCode }, at(12, 1));
    expect(r.status).toBe("paid");
  }
  return o;
}

const ids = (rows: { order: { id: string } }[]) => rows.map((r) => r.order.id);

describe("Trang chủ – Đơn sắp lấy", () => {
  it("L-03 chỉ gồm đơn đã thanh toán của chính khách; chưa đăng nhập hay tài khoản quán ⇒ rỗng", async () => {
    const db = setupDb();
    const merchant = await makeUser(db, "merchant");
    const store = await makeStore(db, merchant);
    const deal = await makeDeal(db, store.id);
    const deal2 = await makeDeal(db, store.id);
    const me = await makeUser(db);
    const other = await makeUser(db);
    const mine = await order(db, me, deal.id);
    await order(db, me, deal2.id, false); // chờ thanh toán: chưa có mã lấy hàng
    await order(db, other, deal.id);

    const rows = await listUpcomingPickups(db, me, at(12, 5));
    expect(ids(rows)).toEqual([mine.id]);
    expect(rows[0]!.order.pickupCode).toMatch(/^[A-Z2-9]{6}$/);
    expect(await listUpcomingPickups(db, null, at(12, 5))).toEqual([]);
    expect(await listUpcomingPickups(db, merchant, at(12, 5))).toEqual([]);
  });

  it("BR-18 giữ đơn tới hết 30 phút sau giờ kết thúc, khung lấy sớm nhất trước, đơn đã lấy thì bỏ", async () => {
    const db = setupDb();
    const merchant = await makeUser(db, "merchant");
    const store = await makeStore(db, merchant);
    const late = await makeDeal(db, store.id, { pickupStart: at(18), pickupEnd: at(20) });
    const early = await makeDeal(db, store.id, { pickupStart: at(13), pickupEnd: at(14) });
    const mid = await makeDeal(db, store.id, { pickupStart: at(15), pickupEnd: at(16) });
    const me = await makeUser(db);
    const a = await order(db, me, late.id);
    const b = await order(db, me, early.id);
    const c = await order(db, me, mid.id);

    expect(ids(await listUpcomingPickups(db, me, at(12, 5)))).toEqual([b.id, c.id, a.id]);
    expect(ids(await listUpcomingPickups(db, me, at(12, 5), 2))).toEqual([b.id, c.id]);
    expect(ids(await listUpcomingPickups(db, me, at(14, 30)))).toEqual([b.id, c.id, a.id]); // 14:00 + 30 phút: vẫn lấy được
    expect(ids(await listUpcomingPickups(db, me, at(14, 30) + 1))).toEqual([c.id, a.id]);

    const code = (await listUpcomingPickups(db, me, at(15))).find((r) => r.order.id === c.id)!.order.pickupCode!;
    await confirmPickup(db, merchant, store.id, code, at(15), S);
    expect(ids(await listUpcomingPickups(db, me, at(15)))).toEqual([a.id]);
  });
});

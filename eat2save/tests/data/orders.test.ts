import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { schema } from "../../src/db/client";
import { AppError } from "../../src/lib/data/common";
import { closeDeal, createDeal, listOpenDeals, listStoreDealsToday, reduceDealQty } from "../../src/lib/data/deals";
import {
  confirmPickup,
  createOrder,
  customerCancelOrder,
  getMyOrder,
  merchantCancelOrder,
  processSepayWebhook,
  sweepExpiredOrders,
  sweepNoShows,
} from "../../src/lib/data/orders";
import { applyReferralCode, expireStalePoints, ledgerInsert, pointsBalance } from "../../src/lib/data/points";
import { adminCreatePayout, merchantRevenue } from "../../src/lib/data/payouts";
import { getMyStore, listMyStores } from "../../src/lib/data/stores";
import { adminMarkRefunded, adminResolveComplaint, createComplaint, createReview } from "../../src/lib/data/support";
import { DEFAULT_SETTINGS as S } from "../../src/lib/rules/settings";
import { addVnMonths, DAY } from "../../src/lib/rules/time";
import { at, makeDeal, makeStore, makeUser, NOON, setupDb } from "../helpers/fixtures";

const bank = { bankName: "VCB", bankAccount: "0011223344", bankHolder: "NGUYEN VAN A" };

async function expectError(p: Promise<unknown>, status: number) {
  await expect(p).rejects.toSatisfy((e: unknown) => e instanceof AppError && e.status === status);
}

async function paidOrder(db: ReturnType<typeof setupDb>, opts: { qty?: number; now?: number } = {}) {
  const merchant = await makeUser(db, "merchant");
  const store = await makeStore(db, merchant);
  const deal = await makeDeal(db, store.id);
  const customer = await makeUser(db);
  const now = opts.now ?? at(12);
  const order = await createOrder(db, customer, { dealId: deal.id, qty: opts.qty ?? 1, usePoints: 0 }, now, S);
  const r = await processSepayWebhook(db, { id: Math.floor(Math.random() * 1e9), transferType: "in", transferAmount: order.amountDue, code: order.paymentCode }, now + 60_000);
  expect(r.status).toBe("paid");
  const fresh = (await db.select().from(schema.orders).where(eq(schema.orders.id, order.id)).get())!;
  return { merchant, store, deal, customer, order: fresh };
}

describe("Đơn hàng – lớp dữ liệu", () => {
  it("BR-03 chưa xác minh email không đặt được đơn", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id);
    const c = await makeUser(db, "customer", false);
    await expectError(createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S), 403);
    await expectError(createOrder(db, null, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S), 401);
  });

  it("BR-05 deal của quán pending/suspended không hiện và không đặt được", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m, { status: "suspended" });
    const d = await makeDeal(db, s.id);
    const c = await makeUser(db);
    expect(await listOpenDeals(db, {}, at(12))).toHaveLength(0);
    await expectError(createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S), 404);
  });

  it("BR-06 tạo deal với giảm 45% bị từ chối", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    await expectError(
      createDeal(db, m, { storeId: s.id, kind: "combo", size: "S", title: "Combo", originalPrice: 45455, qtyTotal: 5, pickupStart: "17:00", pickupEnd: "19:00", allergyNote: "", items: [{ name: "Bánh", quantity: 2 }] }, at(12)),
      400,
    );
    const ok = await createDeal(db, m, { storeId: s.id, kind: "combo", size: "S", title: "Combo", originalPrice: 35000, qtyTotal: 5, pickupStart: "08:00", pickupEnd: "21:00", allergyNote: "", items: [{ name: "Bánh", quantity: 2 }] }, at(7));
    expect(ok.price).toBe(25000);
  });

  it("BR-10 giảm số lượng không dưới số suất đã giữ", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id, { qtyTotal: 5, qtyRemaining: 5 });
    const c = await makeUser(db);
    await createOrder(db, c, { dealId: d.id, qty: 3, usePoints: 0 }, at(12), S);
    await expectError(reduceDealQty(db, m, d.id, 2), 400);
    await reduceDealQty(db, m, d.id, 4);
    const row = (await db.select().from(schema.deals).where(eq(schema.deals.id, d.id)).get())!;
    expect(row).toMatchObject({ qtyTotal: 4, qtyRemaining: 1 });
  });

  it("BR-12 hai khách đặt cùng lúc suất cuối: chỉ một người thành công", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id, { qtyTotal: 1, qtyRemaining: 1 });
    const [c1, c2] = [await makeUser(db), await makeUser(db)];
    const results = await Promise.allSettled([
      createOrder(db, c1, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S),
      createOrder(db, c2, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const row = (await db.select().from(schema.deals).where(eq(schema.deals.id, d.id)).get())!;
    expect(row.qtyRemaining).toBe(0);
  });

  it("BR-13 quá 15 phút chưa trả ⇒ expired, trả suất, trả voucher", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id, { qtyTotal: 2, qtyRemaining: 2 });
    const c = await makeUser(db);
    const o = await createOrder(db, c, { dealId: d.id, qty: 2, usePoints: 0 }, at(12), S);
    expect(o.voucherAmount).toBe(5000);
    expect(await sweepExpiredOrders(db, at(12, 14))).toBe(0);
    expect(await sweepExpiredOrders(db, at(12, 16))).toBe(1);
    const deal = (await db.select().from(schema.deals).where(eq(schema.deals.id, d.id)).get())!;
    expect(deal.qtyRemaining).toBe(2);
    // voucher được trả lại cho đơn sau
    const o2 = await createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12, 20), S);
    expect(o2.voucherAmount).toBe(5000);
  });

  it("BR-15 webhook: trùng giao dịch không xử lý lại; thiếu tiền ⇒ xử lý tay", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id);
    const c = await makeUser(db);
    const o = await createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S);
    const under = await processSepayWebhook(db, { id: 1, transferType: "in", transferAmount: o.amountDue - 1, code: o.paymentCode }, at(12, 1));
    expect(under).toMatchObject({ status: "manual", reason: "underpaid" });
    const ok = await processSepayWebhook(db, { id: 2, transferType: "in", transferAmount: o.amountDue, code: o.paymentCode }, at(12, 2));
    expect(ok.status).toBe("paid");
    const dup = await processSepayWebhook(db, { id: 2, transferType: "in", transferAmount: o.amountDue, code: o.paymentCode }, at(12, 3));
    expect(dup.status).toBe("duplicate");
    const out = await processSepayWebhook(db, { id: 3, transferType: "out", transferAmount: 100, code: o.paymentCode }, at(12, 3));
    expect(out.status).toBe("ignored");
    const manual = await db.select().from(schema.manualTransactions).all();
    expect(manual.map((x) => x.reason)).toEqual(["underpaid"]);
    const paid = (await db.select().from(schema.orders).where(eq(schema.orders.id, o.id)).get())!;
    expect(paid.status).toBe("paid");
    expect(paid.pickupCode).toMatch(/^[A-Z2-9]{6}$/);
  });

  it("BR-15 tiền về khi đơn đã hết hạn ⇒ xử lý tay, không đổi trạng thái đơn", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id);
    const c = await makeUser(db);
    const o = await createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S);
    const r = await processSepayWebhook(db, { id: 9, transferType: "in", transferAmount: o.amountDue, code: o.paymentCode }, at(12, 20));
    expect(r).toMatchObject({ status: "manual", reason: "expired" });
    const row = (await db.select().from(schema.orders).where(eq(schema.orders.id, o.id)).get())!;
    expect(row.status).toBe("expired");
  });

  it("BR-34 chuyển dư: đơn paid và phần dư vào danh sách xử lý tay", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id);
    const c = await makeUser(db);
    const o = await createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S);
    const r = await processSepayWebhook(db, { id: 5, transferType: "in", transferAmount: o.amountDue + 3000, code: o.paymentCode }, at(12, 1));
    expect(r).toMatchObject({ status: "paid", overpaid: 3000 });
    const manual = await db.select().from(schema.manualTransactions).all();
    expect(manual).toHaveLength(1);
    expect(manual[0]).toMatchObject({ reason: "overpaid", amount: 3000 });
  });

  it("BR-18 mã của quán khác ⇒ không tìm thấy; ngoài khung giờ ⇒ từ chối", async () => {
    const db = setupDb();
    const { order, store } = await paidOrder(db);
    const otherMerchant = await makeUser(db, "merchant");
    const otherStore = await makeStore(db, otherMerchant);
    await expectError(confirmPickup(db, otherMerchant, otherStore.id, order.pickupCode!, at(17, 30), S), 404);
    const owner = { id: store.ownerId, email: "", name: "", role: "merchant" as const, emailVerified: true };
    await expectError(confirmPickup(db, owner, store.id, order.pickupCode!, at(16, 30), S), 409);
    const r = await confirmPickup(db, owner, store.id, order.pickupCode!.toLowerCase(), at(19, 30), S);
    expect(r.orderId).toBe(order.id);
  });

  it("BR-19 quá 30 phút sau giờ kết thúc ⇒ no_show, không hoàn tiền", async () => {
    const db = setupDb();
    const { order } = await paidOrder(db);
    expect(await sweepNoShows(db, at(19, 30))).toBe(0);
    expect(await sweepNoShows(db, at(19, 31))).toBe(1);
    const row = (await db.select().from(schema.orders).where(eq(schema.orders.id, order.id)).get())!;
    expect(row.status).toBe("no_show");
    expect(await db.select().from(schema.refunds).all()).toHaveLength(0);
  });

  it("BR-20 khách tự hủy ⇒ refund_pending, trả suất; quá mốc ⇒ từ chối", async () => {
    const db = setupDb();
    const { order, customer, deal } = await paidOrder(db);
    await expectError(customerCancelOrder(db, customer, order.id, bank, at(16, 30)), 409);
    const r = await customerCancelOrder(db, customer, order.id, bank, at(15));
    expect(r.status).toBe("refund_pending");
    const d = (await db.select().from(schema.deals).where(eq(schema.deals.id, deal.id)).get())!;
    expect(d.qtyRemaining).toBe(5);
    const refund = (await db.select().from(schema.refunds).get())!;
    expect(refund).toMatchObject({ amount: order.amountDue, reason: "customer_cancel", bankAccount: bank.bankAccount });
  });

  it("BR-21 quán hủy ⇒ hoàn 100%, ghi số lần hủy", async () => {
    const db = setupDb();
    const { order, merchant, store } = await paidOrder(db);
    await merchantCancelOrder(db, merchant, order.id, at(13));
    const s = (await db.select().from(schema.stores).where(eq(schema.stores.id, store.id)).get())!;
    expect(s.cancelCount).toBe(1);
    const refund = (await db.select().from(schema.refunds).get())!;
    expect(refund).toMatchObject({ amount: order.amountDue, reason: "merchant_cancel" });
  });

  it("BR-23 admin đánh dấu đã hoàn kèm mã giao dịch ⇒ refunded", async () => {
    const db = setupDb();
    const { order, customer } = await paidOrder(db);
    await customerCancelOrder(db, customer, order.id, bank, at(15));
    const admin = await makeUser(db, "admin");
    const refund = (await db.select().from(schema.refunds).get())!;
    await adminMarkRefunded(db, admin, refund.id, "FT123456", at(16));
    const row = (await db.select().from(schema.orders).where(eq(schema.orders.id, order.id)).get())!;
    expect(row.status).toBe("refunded");
    await expectError(adminMarkRefunded(db, customer, refund.id, "FT1", at(16)), 403);
  });

  it("BR-22 BR-35 khiếu nại lỗi quán ⇒ khoản trừ vào kỳ đối soát sau", async () => {
    const db = setupDb();
    const { order, merchant, store, customer } = await paidOrder(db);
    await confirmPickup(db, merchant, store.id, order.pickupCode!, at(17, 30), S);
    await createComplaint(db, customer, order.id, { reason: "Thiếu một bánh trong combo", photoKeys: [], ...bank }, at(18));
    const admin = await makeUser(db, "admin");
    const c = (await db.select().from(schema.complaints).get())!;
    await adminResolveComplaint(db, admin, c.id, { accept: true, refundAmount: 10000, fault: "merchant", note: "" }, at(19));
    const adj = await db.select().from(schema.payoutAdjustments).all();
    expect(adj).toHaveLength(1);
    expect(adj[0]!.amount).toBe(10000);
    const refund = (await db.select().from(schema.refunds).get())!;
    expect(refund.amount).toBe(10000);
  });

  it("BR-24 BR-25 đối soát tuần: tiền quán = giá trị − hoa hồng − phí − thuế; một đơn một kỳ", async () => {
    const db = setupDb();
    const { order, merchant, store } = await paidOrder(db);
    await confirmPickup(db, merchant, store.id, order.pickupCode!, at(17, 30), S);
    const admin = await makeUser(db, "admin");
    const p = await adminCreatePayout(db, admin, store.id, at(12), at(12) + 2 * DAY, S);
    // 25.000 − 3.750 − 200 − 375 = 20.675
    expect(p).toMatchObject({ orderCount: 1, payable: 20675 });
    await expectError(adminCreatePayout(db, admin, store.id, at(12), at(12) + 3 * DAY, S), 409);
    const rev = await merchantRevenue(db, merchant, store.id);
    expect(rev.unpaidNet).toBe(0);
  });

  it("BR-26 voucher đơn đầu chỉ cho một đơn đang giữ tại một thời điểm", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id);
    const c = await makeUser(db);
    const o1 = await createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S);
    const o2 = await createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S);
    expect(o1.voucherAmount).toBe(5000);
    expect(o2.voucherAmount).toBe(0);
  });

  it("BR-26 đơn đầu đã thanh toán rồi bị hủy (chờ hoàn tiền) ⇒ đơn sau được voucher trở lại", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id);
    const c = await makeUser(db);
    const o1 = await createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S);
    expect(o1.voucherAmount).toBe(5000);
    await processSepayWebhook(db, { id: 31, transferType: "in", transferAmount: o1.amountDue, code: o1.paymentCode }, at(12, 1));
    // Đang có đơn đã thanh toán ⇒ đơn sau không có voucher.
    const o2 = await createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12, 2), S);
    expect(o2.voucherAmount).toBe(0);
    await customerCancelOrder(db, c, o1.id, bank, at(12, 5));
    const o3 = await createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12, 6), S);
    expect(o3.voucherAmount).toBe(5000);
  });

  it("BR-34 khách hủy đơn chuyển dư ⇒ chỉ hoàn số tiền phải trả, phần dư nằm ở danh sách xử lý tay", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id);
    const c = await makeUser(db);
    const o = await createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S);
    await processSepayWebhook(db, { id: 41, transferType: "in", transferAmount: o.amountDue + 3000, code: o.paymentCode }, at(12, 1));
    await customerCancelOrder(db, c, o.id, bank, at(13));
    const refunds = await db.select().from(schema.refunds).all();
    expect(refunds).toHaveLength(1);
    expect(refunds[0]!.amount).toBe(o.amountDue);
    const manual = await db.select().from(schema.manualTransactions).all();
    expect(manual).toEqual([expect.objectContaining({ reason: "overpaid", amount: 3000 })]);
  });

  it("BR-34 quán hủy đơn chuyển dư ⇒ hoàn đúng số tiền phải trả (không hoàn trùng phần dư)", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id);
    const c = await makeUser(db);
    const o = await createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S);
    await processSepayWebhook(db, { id: 42, transferType: "in", transferAmount: o.amountDue + 7000, code: o.paymentCode }, at(12, 1));
    await merchantCancelOrder(db, m, o.id, at(13));
    const refund = (await db.select().from(schema.refunds).get())!;
    expect(refund).toMatchObject({ amount: o.amountDue, reason: "merchant_cancel" });
  });

  it("BR-27 BR-28 hoàn tất đơn ⇒ cộng điểm và thưởng người giới thiệu một lần", async () => {
    const db = setupDb();
    const referrer = await makeUser(db);
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id);
    const c = await makeUser(db);
    const code = (await db.select().from(schema.user).where(eq(schema.user.id, referrer.id)).get())!.referralCode!;
    await applyReferralCode(db, c, code, at(11));
    await expectError(applyReferralCode(db, c, code, at(11)), 400);
    await expectError(applyReferralCode(db, referrer, code, at(11)), 400);
    const o = await createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 0 }, at(12), S);
    await processSepayWebhook(db, { id: 77, transferType: "in", transferAmount: o.amountDue, code: o.paymentCode }, at(12, 1));
    const paid = (await db.select().from(schema.orders).where(eq(schema.orders.id, o.id)).get())!;
    const r = await confirmPickup(db, m, s.id, paid.pickupCode!, at(17), S);
    expect(r.points).toBe(20); // trả 20.000đ
    expect(await pointsBalance(db, c.id)).toBe(20);
    expect(await pointsBalance(db, referrer.id)).toBe(50);
  });

  it("BR-27 dùng điểm khi đặt, điểm hết hạn sau 3 tháng không tích", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id, { price: 35000, originalPrice: 50000, size: "M" });
    const c = await makeUser(db);
    await ledgerInsert(db, c.id, 150, "earn", at(10)).run();
    const o = await createOrder(db, c, { dealId: d.id, qty: 1, usePoints: 150 }, at(12), S);
    expect(o).toMatchObject({ pointsUsed: 100, pointsDiscount: 5000, amountDue: 25000 });
    expect(await pointsBalance(db, c.id)).toBe(50);
    expect(await expireStalePoints(db, addVnMonths(at(10), 3) - 1, S)).toBe(0);
    expect(await expireStalePoints(db, addVnMonths(at(10), 3), S)).toBe(1);
    expect(await pointsBalance(db, c.id)).toBe(0);
  });

  it("BR-29 hoàn tiền sau khi đã tích điểm ⇒ trừ lại, số dư không âm", async () => {
    const db = setupDb();
    const { order, merchant, store, customer } = await paidOrder(db);
    await confirmPickup(db, merchant, store.id, order.pickupCode!, at(17, 30), S);
    expect(await pointsBalance(db, customer.id)).toBe(20);
    // khách tiêu bớt điểm ở nơi khác ⇒ chỉ còn 5
    await ledgerInsert(db, customer.id, -15, "redeem", at(17, 40)).run();
    await createComplaint(db, customer, order.id, { reason: "Đồ ăn bị hỏng không ăn được", photoKeys: [], ...bank }, at(18));
    const admin = await makeUser(db, "admin");
    const c = (await db.select().from(schema.complaints).get())!;
    await adminResolveComplaint(db, admin, c.id, { accept: true, refundAmount: 20000, fault: "other", note: "" }, at(19));
    expect(await pointsBalance(db, customer.id)).toBe(0);
  });

  it("BR-30 chỉ đánh giá đơn completed, một lần", async () => {
    const db = setupDb();
    const { order, merchant, store, customer } = await paidOrder(db);
    await expectError(createReview(db, customer, order.id, { rating: 5, comment: "" }, at(13)), 400);
    await confirmPickup(db, merchant, store.id, order.pickupCode!, at(17, 30), S);
    await createReview(db, customer, order.id, { rating: 5, comment: "Ngon" }, at(18));
    await expectError(createReview(db, customer, order.id, { rating: 4, comment: "" }, at(18)), 400);
  });
});

describe("Phân quyền – L-03 / L-04", () => {
  it("L-03 quán A không đọc/sửa được quán, deal, đơn, doanh thu của quán B; khách X không xem được đơn của khách Y", async () => {
    const db = setupDb();
    const { order, store, customer, deal } = await paidOrder(db);
    const otherMerchant = await makeUser(db, "merchant");
    await makeStore(db, otherMerchant);
    await expectError(getMyStore(db, otherMerchant, store.id), 404);
    await expectError(merchantRevenue(db, otherMerchant, store.id), 404);
    await expectError(merchantCancelOrder(db, otherMerchant, order.id, at(13)), 404);
    await expectError(listStoreDealsToday(db, otherMerchant, store.id, at(13)), 404);
    await expectError(reduceDealQty(db, otherMerchant, deal.id, 4), 404);
    await expectError(closeDeal(db, otherMerchant, deal.id, at(13)), 404);
    await expectError(
      createDeal(db, otherMerchant, { storeId: store.id, kind: "item", title: "x", price: 10000, originalPrice: 14000, qtyTotal: 1, pickupStart: "17:00", pickupEnd: "19:00", allergyNote: "", items: [] }, at(12)),
      404,
    );
    const untouched = (await db.select().from(schema.deals).where(eq(schema.deals.id, deal.id)).get())!;
    expect(untouched).toMatchObject({ status: "open", qtyTotal: deal.qtyTotal });
    expect((await listMyStores(db, otherMerchant)).every((s) => s.ownerId === otherMerchant.id)).toBe(true);
    const otherCustomer = await makeUser(db);
    await expectError(getMyOrder(db, otherCustomer, order.id, at(13)), 404);
    expect((await getMyOrder(db, customer, order.id, at(13))).order.id).toBe(order.id);
  });

  it("L-04 khách gọi thao tác của quán/admin ⇒ 403", async () => {
    const db = setupDb();
    const c = await makeUser(db);
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    await expectError(createDeal(db, c, { storeId: s.id, kind: "item", title: "x", price: 10000, originalPrice: 14000, qtyTotal: 1, pickupStart: "17:00", pickupEnd: "19:00", allergyNote: "", items: [] }, at(12)), 403);
    await expectError(adminCreatePayout(db, c, s.id, NOON, NOON + 8 * DAY, S), 403);
  });
});

describe("Truy vấn có tham số – L-08", () => {
  it("L-08 tìm kiếm với ' OR 1=1 --, ký tự đại diện LIKE hay lệnh SQL không trả thêm dữ liệu, bảng còn nguyên", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    await makeDeal(db, s.id);
    await makeDeal(db, s.id, { title: "Bánh mì thịt" });
    expect(await listOpenDeals(db, {}, at(12))).toHaveLength(2);
    expect(await listOpenDeals(db, { q: "Bánh mì" }, at(12))).toHaveLength(1);
    for (const q of ["' OR 1=1 --", "' OR '1'='1", "%", "_", "\" OR \"\"=\"", "'; DROP TABLE deals; --"]) {
      expect(await listOpenDeals(db, { q }, at(12))).toHaveLength(0);
    }
    expect(await listOpenDeals(db, {}, at(12))).toHaveLength(2);
  });
});

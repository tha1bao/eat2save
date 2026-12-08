import { describe, expect, it } from "vitest";
import { schema, type Db } from "../../src/db/client";
import type { Actor } from "../../src/lib/data/common";
import { listOpenDeals } from "../../src/lib/data/deals";
import {
  clearMyViews,
  countMyViews,
  listMapStores,
  personalizationAllowed,
  purgeOldViews,
  recommendDeals,
  recordView,
  setPersonalization,
  similarTo,
} from "../../src/lib/data/discovery";
import { hitRateLimit } from "../../src/lib/data/rateLimit";
import { LIMITS } from "../../src/lib/rules/rateLimit";
import { DAY, MINUTE } from "../../src/lib/rules/time";
import { personalizationSchema, storeSearchSchema, viewInputSchema } from "../../src/lib/schemas";
import { at, makeDeal, makeStore, makeUser, setupDb } from "../helpers/fixtures";

const NOW = at(12);
let code = 0;

type OrderStatus = (typeof schema.orders.$inferInsert)["status"];
async function makeOrder(db: Db, user: Actor, deal: { id: string; storeId: string; price: number }, status: OrderStatus, createdAt: number) {
  code++;
  await db
    .insert(schema.orders)
    .values({
      id: crypto.randomUUID(),
      paymentCode: `E2S${String(code).padStart(8, "0")}`,
      userId: user.id,
      storeId: deal.storeId,
      dealId: deal.id,
      qty: 1,
      unitPrice: deal.price,
      subtotal: deal.price,
      amountDue: deal.price,
      commissionBps: 1500,
      feeBps: 80,
      taxBps: 150,
      status,
      createdAt,
      expiresAt: createdAt + 15 * MINUTE,
    })
    .run();
}

const yesterday = { status: "closed" as const, pickupStart: at(17) - DAY, pickupEnd: at(19) - DAY, createdAt: at(9) - DAY };

describe("Tìm kiếm & bản đồ – BR-36, BR-37", () => {
  it("BR-36 ô tìm deal ở trang chủ không phân biệt dấu và khớp cả món trong combo", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const s = await makeStore(db, m);
    const thit = await makeDeal(db, s.id, { title: "Bánh mì thịt" });
    const combo = await makeDeal(db, s.id, { title: "Combo M tiệm bánh" });
    await db.insert(schema.dealItems).values({ id: crypto.randomUUID(), dealId: combo.id, name: "Bánh flan", quantity: 2, position: 0 }).run();
    expect((await listOpenDeals(db, { q: "banh mi" }, NOW)).map((d) => d.deal.id)).toEqual([thit.id]);
    expect((await listOpenDeals(db, { q: "FLAN" }, NOW)).map((d) => d.deal.id)).toEqual([combo.id]);
    expect((await listOpenDeals(db, { q: "flan" }, NOW))[0]!.items.map((i) => i.name)).toEqual(["Bánh flan"]);
    expect(await listOpenDeals(db, { q: "mi" }, NOW)).toHaveLength(1); // "mi" không khớp giữa chữ "tiệm"
  });

  it("BR-37 bản đồ chỉ có quán active, kèm số deal đang nhận đơn, giá thấp nhất; lọc loại / đang có deal", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const a = await makeStore(db, m, { name: "Tiệm bánh Mộc", type: "bakery" });
    const b = await makeStore(db, m, { name: "Cà phê Gió", type: "cafe", address: "Đường 21, Tân Xã" });
    const pending = await makeStore(db, m, { name: "Bánh cuốn chờ duyệt", status: "pending" });
    const locked = await makeStore(db, m, { name: "Quán bị khóa", status: "suspended" });
    await makeDeal(db, a.id, { price: 35000, originalPrice: 50000 });
    const hoaCuc = await makeDeal(db, a.id, { title: "Bánh mì hoa cúc", price: 25000 });
    await makeDeal(db, a.id, { ...yesterday, price: 10000 });
    await makeDeal(db, a.id, { price: 5000, originalPrice: 7000, pickupStart: at(11), pickupEnd: at(12, 20) }); // còn < 30 phút (BR-09)
    await makeDeal(db, pending.id);
    await makeDeal(db, locked.id);

    const all = await listMapStores(db, null, {}, NOW);
    expect(all.total).toBe(2);
    expect(all.stores.map((s) => s.id)).toEqual([a.id, b.id]);
    expect(all.stores[0]).toMatchObject({ openDeals: 2, minPrice: 25000, lat: 21.0, lng: 105.5 });
    expect(all.stores[1]).toMatchObject({ openDeals: 0, minPrice: null });

    expect((await listMapStores(db, null, { q: "ca phe" }, NOW)).stores.map((s) => s.id)).toEqual([b.id]);
    expect((await listMapStores(db, null, { q: "duong 21" }, NOW)).stores.map((s) => s.id)).toEqual([b.id]);
    expect((await listMapStores(db, null, { q: "hoa cuc" }, NOW)).stores.map((s) => s.id)).toEqual([hoaCuc.storeId]);
    expect((await listMapStores(db, null, { q: "cuon" }, NOW)).stores).toEqual([]);
    expect((await listMapStores(db, null, { open: "1" }, NOW)).stores.map((s) => s.id)).toEqual([a.id]);
    expect((await listMapStores(db, null, { type: "cafe" }, NOW)).stores.map((s) => s.id)).toEqual([b.id]);
  });

  it("L-07 tham số tìm quán, ghi lượt xem, bật/tắt gợi ý đều được kiểm bằng Zod", () => {
    expect(storeSearchSchema.safeParse({ q: "x".repeat(61) }).success).toBe(false);
    expect(storeSearchSchema.safeParse({ type: "pizza" }).success).toBe(false);
    expect(storeSearchSchema.safeParse({ open: "yes" }).success).toBe(false);
    expect(viewInputSchema.safeParse({ kind: "order", id: crypto.randomUUID() }).success).toBe(false);
    expect(viewInputSchema.safeParse({ kind: "deal", id: "' OR 1=1 --" }).success).toBe(false);
    expect(viewInputSchema.safeParse({ kind: "store", id: crypto.randomUUID() }).success).toBe(true);
    expect(personalizationSchema.safeParse({ enabled: "false" }).success).toBe(false);
    expect(personalizationSchema.safeParse({ enabled: false }).success).toBe(true);
  });
});

describe("Lịch sử xem – BR-38", () => {
  it("BR-38 chỉ ghi cho khách đang bật gợi ý; cùng deal trong 30 phút chỉ tính 1 lượt", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const admin = await makeUser(db, "admin");
    const x = await makeUser(db);
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id);
    const slot = Math.floor(NOW / (30 * MINUTE)) * 30 * MINUTE;

    expect(await personalizationAllowed(db, x)).toBe(true); // mặc định bật
    expect(await recordView(db, x, { kind: "deal", id: d.id }, slot)).toBe(true);
    expect(await recordView(db, x, { kind: "deal", id: d.id }, slot + 29 * MINUTE)).toBe(false);
    expect(await recordView(db, x, { kind: "deal", id: d.id }, slot + 30 * MINUTE)).toBe(true);
    expect(await recordView(db, x, { kind: "store", id: s.id }, slot)).toBe(true);
    expect(await countMyViews(db, x)).toBe(3);

    for (const other of [null, m, admin]) expect(await recordView(db, other, { kind: "deal", id: d.id }, slot)).toBe(false);
    expect(await db.select().from(schema.userViews).all()).toHaveLength(3);

    await setPersonalization(db, x, false, NOW);
    expect(await personalizationAllowed(db, x)).toBe(false);
    expect(await recordView(db, x, { kind: "store", id: s.id }, slot + DAY)).toBe(false);
    await setPersonalization(db, x, true, NOW);
    expect(await recordView(db, x, { kind: "store", id: s.id }, slot + DAY)).toBe(true);
    await expect(setPersonalization(db, m, false, NOW)).rejects.toMatchObject({ status: 403 });

    const hidden = await makeStore(db, m, { status: "pending" });
    await expect(recordView(db, x, { kind: "store", id: hidden.id }, slot)).rejects.toMatchObject({ status: 404 });
    await expect(recordView(db, x, { kind: "deal", id: crypto.randomUUID() }, slot)).rejects.toMatchObject({ status: 404 });
  });

  it("BR-38 L-03 khách chỉ xóa được lịch sử của mình; cron xóa lượt xem quá 90 ngày", async () => {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const x = await makeUser(db);
    const y = await makeUser(db);
    const s = await makeStore(db, m);
    const d = await makeDeal(db, s.id);
    await recordView(db, x, { kind: "deal", id: d.id }, NOW);
    await recordView(db, x, { kind: "store", id: s.id }, NOW);
    await recordView(db, y, { kind: "deal", id: d.id }, NOW - 91 * DAY);
    await recordView(db, y, { kind: "store", id: s.id }, NOW - 89 * DAY);

    expect(await clearMyViews(db, x)).toBe(2);
    expect(await countMyViews(db, x)).toBe(0);
    expect(await countMyViews(db, y)).toBe(2);
    await expect(clearMyViews(db, m)).rejects.toMatchObject({ status: 403 });
    await expect(clearMyViews(db, null)).rejects.toMatchObject({ status: 401 });

    expect(await purgeOldViews(db, NOW)).toBe(1);
    expect(await countMyViews(db, y)).toBe(1);
  });

  it("L-05 ghi lượt xem tối đa 120 lần/giờ/tài khoản", async () => {
    const db = setupDb();
    const results: boolean[] = [];
    for (let i = 0; i < 121; i++) results.push(await hitRateLimit(db, "views", "u-x", LIMITS.views, NOW + i));
    expect(results.filter(Boolean)).toHaveLength(120);
    expect(results.at(-1)).toBe(false);
  });
});

describe("Gợi ý – BR-39, BR-40", () => {
  async function scenario() {
    const db = setupDb();
    const m = await makeUser(db, "merchant");
    const x = await makeUser(db);
    const y = await makeUser(db);
    const s1 = await makeStore(db, m, { name: "Tiệm bánh quen", type: "bakery" });
    const s2 = await makeStore(db, m, { name: "Cà phê", type: "cafe" });
    const s3 = await makeStore(db, m, { name: "Cơm Y hay mua", type: "rice" });
    const s4 = await makeStore(db, m, { name: "Cơm xa", type: "rice", lat: 21.06, lng: 105.6 });
    const old1 = await makeDeal(db, s1.id, yesterday);
    const old3 = await makeDeal(db, s3.id, yesterday);
    const d1 = await makeDeal(db, s1.id);
    const d1b = await makeDeal(db, s1.id);
    const d2 = await makeDeal(db, s2.id);
    const d3 = await makeDeal(db, s3.id);
    const d4 = await makeDeal(db, s4.id);
    await makeOrder(db, x, old1, "completed", NOW - 2 * DAY); // x từng mua ở s1
    await makeOrder(db, x, d1b, "paid", NOW - 30 * MINUTE); // x đang có đơn d1b ⇒ không gợi ý lại
    await makeOrder(db, y, old1, "completed", NOW - 3 * DAY); // y mua ở s1 và s3
    await makeOrder(db, y, old3, "completed", NOW - 3 * DAY);
    return { db, m, x, y, s1, s3, d1, d1b, d2, d3, d4 };
  }

  it("BR-39 quán từng mua đứng đầu; khách cùng gu cũng mua được ưu tiên; bỏ deal đang có đơn", async () => {
    const { db, x, d1, d1b, d3 } = await scenario();
    const deals = await listOpenDeals(db, {}, NOW);
    const r = await recommendDeals(db, x, deals, new Map(), NOW);
    expect(r.mode).toBe("personal");
    expect(r.items[0]).toMatchObject({ deal: { id: d1.id }, reason: "Bạn từng mua ở quán này" });
    expect(r.items[1]).toMatchObject({ deal: { id: d3.id }, reason: "Khách cùng gu với bạn cũng mua ở đây" });
    expect(r.items.some((i) => i.deal.id === d1b.id)).toBe(false);
    expect(r.items.length).toBeLessThanOrEqual(6);
  });

  it("BR-39 tắt gợi ý, khách chưa đăng nhập hoặc tài khoản quán ⇒ chỉ gợi ý chung, không dùng dữ liệu cá nhân", async () => {
    const { db, m, x } = await scenario();
    const deals = await listOpenDeals(db, {}, NOW);
    await setPersonalization(db, x, false, NOW);
    for (const who of [x, null, m]) {
      const r = await recommendDeals(db, who, deals, new Map(), NOW);
      expect(r.mode).toBe("popular");
      expect(r.items.map((i) => i.reason)).not.toContain("Bạn từng mua ở quán này");
    }
    const map = await listMapStores(db, x, {}, NOW);
    expect(map.mode).toBe("popular");
  });

  it("BR-39 bản đồ tô nổi quán có deal được gợi ý", async () => {
    const { db, x, s1, s3 } = await scenario();
    const map = await listMapStores(db, x, {}, NOW);
    expect(map.mode).toBe("personal");
    const flagged = map.stores.filter((s) => s.recommended).map((s) => s.id);
    expect(flagged).toContain(s1.id);
    expect(flagged).toContain(s3.id);
  });

  it("BR-40 có thể bạn thích: khách mua ở quán này cũng mua quán khác, không gồm deal đang xem", async () => {
    const { db, d1, d3 } = await scenario();
    const current = (await listOpenDeals(db, {}, NOW)).find((d) => d.deal.id === d1.id)!;
    const r = await similarTo(db, null, current, NOW);
    expect(r.length).toBeLessThanOrEqual(4);
    expect(r.some((i) => i.deal.id === d1.id)).toBe(false);
    expect(r[0]).toMatchObject({ deal: { id: d3.id }, reason: "Khách mua ở quán này cũng mua" });
  });
});

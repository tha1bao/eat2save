import { and, asc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { schema, type Db } from "../../db/client";
import { checkComboItems, checkPickupWindow, checkReduceQty, orderCutoff } from "../rules/deal";
import { checkDiscount, COMBO_PRICES } from "../rules/pricing";
import { filterByQuery } from "../rules/search";
import { DAY, vnDayStart, vnTimeOnDay, formatVnTime } from "../rules/time";
import type { DealInput } from "../schemas";
import { badRequest, changes, conflict, newId, notFound, type Actor } from "./common";
import { getMyStore } from "./stores";

export type Deal = typeof schema.deals.$inferSelect;
export type DealItem = typeof schema.dealItems.$inferSelect;

/** Tạo deal (BR-06, BR-07, BR-08, BR-33). Giá combo cố định theo size. */
export async function createDeal(db: Db, actor: Actor | null, input: DealInput, now: number): Promise<Deal> {
  const store = await getMyStore(db, actor, input.storeId);
  if (store.status !== "active") throw conflict("Quán chưa được duyệt hoặc đang bị khóa, chưa đăng deal được");

  const price = input.kind === "combo" ? COMBO_PRICES[input.size!] : input.price!;
  const discount = checkDiscount(price, input.originalPrice);
  if (!discount.ok) throw badRequest(discount.message);
  if (input.kind === "combo") {
    const items = checkComboItems(input.items);
    if (!items.ok) throw badRequest(items.message);
  }
  const pickupStart = vnTimeOnDay(now, input.pickupStart);
  const pickupEnd = vnTimeOnDay(now, input.pickupEnd);
  const window = checkPickupWindow(now, pickupStart, pickupEnd);
  if (!window.ok) throw badRequest(window.message);

  const deal: Deal = {
    id: newId(),
    storeId: store.id,
    kind: input.kind,
    size: input.kind === "combo" ? input.size! : null,
    title: input.title,
    price,
    originalPrice: input.originalPrice,
    qtyTotal: input.qtyTotal,
    qtyRemaining: input.qtyTotal,
    pickupStart,
    pickupEnd,
    imageKey: input.imageKey ?? null,
    allergyNote: input.allergyNote,
    status: "open",
    createdAt: now,
    closedAt: null,
  };
  const items = input.items.map((it, i) => ({
    id: newId(),
    dealId: deal.id,
    name: it.name,
    quantity: it.quantity,
    position: i,
  }));
  if (items.length > 0) {
    await db.batch([db.insert(schema.deals).values(deal), db.insert(schema.dealItems).values(items)]);
  } else {
    await db.insert(schema.deals).values(deal).run();
  }
  return deal;
}

/** "Đăng lại deal hôm qua": sao chép deal của ngày hôm qua sang hôm nay (cùng giờ). */
export async function repostYesterday(db: Db, actor: Actor | null, storeId: string, now: number) {
  const store = await getMyStore(db, actor, storeId);
  const today = vnDayStart(now);
  const yesterday = await db
    .select()
    .from(schema.deals)
    .where(
      and(
        eq(schema.deals.storeId, store.id),
        gte(schema.deals.createdAt, today - DAY),
        lt(schema.deals.createdAt, today),
      ),
    )
    .all();
  const created: Deal[] = [];
  const skipped: string[] = [];
  for (const d of yesterday) {
    const items = await db.select().from(schema.dealItems).where(eq(schema.dealItems.dealId, d.id)).all();
    try {
      created.push(
        await createDeal(
          db,
          actor,
          {
            storeId: store.id,
            kind: d.kind,
            size: d.size,
            title: d.title,
            price: d.price,
            originalPrice: d.originalPrice,
            qtyTotal: d.qtyTotal,
            pickupStart: formatVnTime(d.pickupStart),
            pickupEnd: formatVnTime(d.pickupEnd),
            imageKey: d.imageKey,
            allergyNote: d.allergyNote,
            items: items.map((i) => ({ name: i.name, quantity: i.quantity })),
          },
          now,
        ),
      );
    } catch (e) {
      skipped.push(`${d.title}: ${(e as Error).message}`);
    }
  }
  return { created, skipped, found: yesterday.length };
}

async function getMyDeal(db: Db, actor: Actor | null, dealId: string): Promise<Deal> {
  const deal = await db.select().from(schema.deals).where(eq(schema.deals.id, dealId)).get();
  if (!deal) throw notFound("Không tìm thấy deal");
  await getMyStore(db, actor, deal.storeId); // ném 404 nếu không phải quán của mình
  return deal;
}

/** BR-10: giảm số lượng nhưng không dưới số suất đã giữ/bán — UPDATE có điều kiện. */
export async function reduceDealQty(db: Db, actor: Actor | null, dealId: string, newTotal: number): Promise<void> {
  const deal = await getMyDeal(db, actor, dealId);
  const check = checkReduceQty(deal.qtyTotal, deal.qtyRemaining, newTotal);
  if (!check.ok) throw badRequest(check.message);
  const res = await db
    .update(schema.deals)
    .set({
      qtyRemaining: sql`${schema.deals.qtyRemaining} - (${schema.deals.qtyTotal} - ${newTotal})`,
      qtyTotal: newTotal,
    })
    .where(
      and(
        eq(schema.deals.id, deal.id),
        sql`${schema.deals.qtyTotal} - ${schema.deals.qtyRemaining} <= ${newTotal}`,
        sql`${newTotal} <= ${schema.deals.qtyTotal}`,
      ),
    )
    .run();
  if (changes(res) === 0) throw conflict("Số suất đã được giữ vừa thay đổi, vui lòng thử lại");
}

/** BR-10: đóng deal sớm (đơn đã giữ/bán vẫn giữ nguyên). */
export async function closeDeal(db: Db, actor: Actor | null, dealId: string, now: number): Promise<void> {
  const deal = await getMyDeal(db, actor, dealId);
  await db
    .update(schema.deals)
    .set({ status: "closed", closedAt: now })
    .where(and(eq(schema.deals.id, deal.id), eq(schema.deals.status, "open")))
    .run();
}

export async function listStoreDealsToday(db: Db, actor: Actor | null, storeId: string, now: number) {
  const store = await getMyStore(db, actor, storeId);
  const today = vnDayStart(now);
  return db
    .select()
    .from(schema.deals)
    .where(and(eq(schema.deals.storeId, store.id), gte(schema.deals.pickupEnd, today)))
    .orderBy(asc(schema.deals.pickupStart))
    .all();
}

// ───── Công khai ─────
export type PublicDeal = {
  deal: Deal;
  store: { id: string; name: string; type: "bakery" | "cafe" | "rice"; address: string; lat: number; lng: number; imageKey: string | null };
  items: DealItem[];
};

export type DealFilter = { type?: "bakery" | "cafe" | "rice"; size?: "S" | "M" | "L"; from?: string; q?: string; storeId?: string };

/** Số deal tối đa trả về một lần (trang chủ, bản đồ, gợi ý). */
const OPEN_DEALS_LIMIT = 100;
/** Số deal đọc từ D1 trước khi lọc theo từ khóa ở server (BR-36). */
const OPEN_DEALS_SCAN = 300;

/** Deal đang nhận đơn ở các quán active (BR-05, BR-09); từ khóa lọc không dấu theo BR-36. */
export async function listOpenDeals(db: Db, filter: DealFilter, now: number): Promise<PublicDeal[]> {
  const conds = [
    eq(schema.deals.status, "open"),
    eq(schema.stores.status, "active"),
    sql`${schema.deals.qtyRemaining} > 0`,
    gte(schema.deals.pickupEnd, now + 30 * 60_000),
  ];
  if (filter.type) conds.push(eq(schema.stores.type, filter.type));
  if (filter.size) conds.push(eq(schema.deals.size, filter.size));
  if (filter.storeId) conds.push(eq(schema.deals.storeId, filter.storeId));
  if (filter.from) conds.push(gte(schema.deals.pickupEnd, vnTimeOnDay(now, filter.from)));
  const where = and(...conds);
  const [rows, items] = await Promise.all([
    db
      .select({
        deal: schema.deals,
        store: {
          id: schema.stores.id,
          name: schema.stores.name,
          type: schema.stores.type,
          address: schema.stores.address,
          lat: schema.stores.lat,
          lng: schema.stores.lng,
          imageKey: schema.stores.imageKey,
        },
      })
      .from(schema.deals)
      .innerJoin(schema.stores, eq(schema.stores.id, schema.deals.storeId))
      .where(where)
      .orderBy(asc(schema.deals.pickupStart))
      .limit(filter.q ? OPEN_DEALS_SCAN : OPEN_DEALS_LIMIT)
      .all(),
    // Món của đúng các deal trên, lấy bằng JOIN cùng điều kiện (D1 giới hạn 100 tham số/truy vấn nên không dùng IN (...ids)).
    db
      .select({ item: schema.dealItems })
      .from(schema.dealItems)
      .innerJoin(schema.deals, eq(schema.deals.id, schema.dealItems.dealId))
      .innerJoin(schema.stores, eq(schema.stores.id, schema.deals.storeId))
      .where(where)
      .orderBy(asc(schema.dealItems.position))
      .all(),
  ]);
  const byDeal = new Map<string, DealItem[]>();
  for (const { item } of items) byDeal.set(item.dealId, [...(byDeal.get(item.dealId) ?? []), item]);
  const deals = rows.map((r) => ({ ...r, items: byDeal.get(r.deal.id) ?? [] }));
  return filterByQuery(deals, filter.q, (d) => [d.deal.title, d.store.name, ...d.items.map((i) => i.name)]).slice(0, OPEN_DEALS_LIMIT);
}

/** Chi tiết deal công khai (kể cả đã hết suất, để hiển thị trạng thái). */
export async function getPublicDeal(db: Db, dealId: string): Promise<PublicDeal> {
  const row = await db
    .select({
      deal: schema.deals,
      store: {
        id: schema.stores.id,
        name: schema.stores.name,
        type: schema.stores.type,
        address: schema.stores.address,
        lat: schema.stores.lat,
        lng: schema.stores.lng,
        imageKey: schema.stores.imageKey,
      },
    })
    .from(schema.deals)
    .innerJoin(schema.stores, eq(schema.stores.id, schema.deals.storeId))
    .where(and(eq(schema.deals.id, dealId), eq(schema.stores.status, "active")))
    .get();
  if (!row) throw notFound("Không tìm thấy deal");
  const items = await db
    .select()
    .from(schema.dealItems)
    .where(eq(schema.dealItems.dealId, dealId))
    .orderBy(asc(schema.dealItems.position))
    .all();
  return { ...row, items };
}

/** Cron: đóng deal đã qua giờ kết thúc (BR-09). */
export async function closeOverdueDeals(db: Db, now: number): Promise<number> {
  const res = await db
    .update(schema.deals)
    .set({ status: "closed", closedAt: now })
    .where(and(eq(schema.deals.status, "open"), lt(schema.deals.pickupEnd, now)))
    .run();
  return changes(res);
}

export { orderCutoff };

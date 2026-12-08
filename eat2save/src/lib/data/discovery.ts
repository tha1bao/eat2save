// Bản đồ quán, tìm quán, lịch sử xem và gợi ý (BR-36 → BR-40).
// Dữ liệu cá nhân (lượt xem, đơn, đánh giá) chỉ đọc theo đúng người đang đăng nhập (L-03).
import { and, asc, avg, count, desc, eq, gte, inArray, lt, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { schema, type Db } from "../../db/client";
import {
  buildProfile,
  historyCutoff,
  recommendHome,
  similarDeals,
  viewBucket,
  type Candidate,
  type Profile,
  type Signal,
} from "../rules/recommend";
import { searchStores } from "../rules/search";
import { changes, newId, notFound, requireRole, type Actor } from "./common";
import { listOpenDeals, type PublicDeal } from "./deals";

/** Đơn được tính là "đã mua" (BR-39). */
const PURCHASED = ["paid", "completed", "no_show"] as const;
/** Đơn còn đang giữ suất / chưa lấy – không gợi ý lại deal đó (BR-39). */
const ACTIVE = ["pending_payment", "paid"] as const;
/** Tối đa số tín hiệu đọc cho một khách (chặn truy vấn quá lớn). */
const MAX_SIGNALS = 1000;

type Ratings = Map<string, { avg: number; count: number }>;

// ───── BR-38: bật/tắt gợi ý theo sở thích, lịch sử xem ─────

/** Có được dùng dữ liệu cá nhân của người này để gợi ý không: chỉ khách, và đang bật (mặc định bật). */
export async function personalizationAllowed(db: Db, actor: Actor | null): Promise<boolean> {
  if (!actor || actor.role !== "customer") return false;
  const row = await db.select({ on: schema.userPrefs.personalize }).from(schema.userPrefs).where(eq(schema.userPrefs.userId, actor.id)).get();
  return row?.on ?? true;
}

export async function setPersonalization(db: Db, actor: Actor | null, enabled: boolean, now: number): Promise<void> {
  const a = requireRole(actor, "customer");
  await db
    .insert(schema.userPrefs)
    .values({ userId: a.id, personalize: enabled, updatedAt: now })
    .onConflictDoUpdate({ target: schema.userPrefs.userId, set: { personalize: enabled, updatedAt: now } })
    .run();
}

/**
 * BR-38: ghi một lượt xem deal/quán. Chỉ ghi cho khách đang bật gợi ý; deal/quán phải thuộc quán active.
 * Cùng deal/quán trong một khung 30 phút ⇒ không ghi thêm (UNIQUE + DO NOTHING, nguyên tử).
 * Trả về true nếu đã ghi dòng mới.
 */
export async function recordView(db: Db, actor: Actor | null, input: { kind: "deal" | "store"; id: string }, now: number): Promise<boolean> {
  if (!(await personalizationAllowed(db, actor))) return false;
  const storeId =
    input.kind === "deal"
      ? (
          await db
            .select({ storeId: schema.deals.storeId })
            .from(schema.deals)
            .innerJoin(schema.stores, eq(schema.stores.id, schema.deals.storeId))
            .where(and(eq(schema.deals.id, input.id), eq(schema.stores.status, "active")))
            .get()
        )?.storeId
      : (
          await db
            .select({ id: schema.stores.id })
            .from(schema.stores)
            .where(and(eq(schema.stores.id, input.id), eq(schema.stores.status, "active")))
            .get()
        )?.id;
  if (!storeId) throw notFound(input.kind === "deal" ? "Không tìm thấy deal" : "Không tìm thấy quán");
  const res = await db
    .insert(schema.userViews)
    .values({ id: newId(), userId: actor!.id, kind: input.kind, targetId: input.id, storeId, bucket: viewBucket(now), createdAt: now })
    .onConflictDoNothing()
    .run();
  return changes(res) > 0;
}

/** Số lượt xem đang lưu của chính mình (trang Tài khoản). */
export async function countMyViews(db: Db, actor: Actor | null): Promise<number> {
  const a = requireRole(actor, "customer");
  const [row] = await db.select({ n: count() }).from(schema.userViews).where(eq(schema.userViews.userId, a.id)).all();
  return row?.n ?? 0;
}

/** BR-38: "Xóa lịch sử xem" – chỉ xóa của chính mình. */
export async function clearMyViews(db: Db, actor: Actor | null): Promise<number> {
  const a = requireRole(actor, "customer");
  return changes(await db.delete(schema.userViews).where(eq(schema.userViews.userId, a.id)).run());
}

/** BR-38: cron hằng ngày xóa lượt xem quá 90 ngày. */
export async function purgeOldViews(db: Db, now: number): Promise<number> {
  return changes(await db.delete(schema.userViews).where(lt(schema.userViews.createdAt, historyCutoff(now))).run());
}

// ───── Tín hiệu cá nhân (BR-39) ─────

async function personalSignals(db: Db, userId: string, now: number): Promise<Signal[]> {
  const since = historyCutoff(now);
  const [orders, views, reviews] = await Promise.all([
    db
      .select({ storeId: schema.orders.storeId, storeType: schema.stores.type, at: schema.orders.createdAt })
      .from(schema.orders)
      .innerJoin(schema.stores, eq(schema.stores.id, schema.orders.storeId))
      .where(and(eq(schema.orders.userId, userId), inArray(schema.orders.status, [...PURCHASED]), gte(schema.orders.createdAt, since)))
      .orderBy(desc(schema.orders.createdAt))
      .limit(MAX_SIGNALS)
      .all(),
    db
      .select({ storeId: schema.userViews.storeId, storeType: schema.stores.type, at: schema.userViews.createdAt })
      .from(schema.userViews)
      .innerJoin(schema.stores, eq(schema.stores.id, schema.userViews.storeId))
      .where(and(eq(schema.userViews.userId, userId), gte(schema.userViews.createdAt, since)))
      .orderBy(desc(schema.userViews.createdAt))
      .limit(MAX_SIGNALS)
      .all(),
    db
      .select({ storeId: schema.reviews.storeId, storeType: schema.stores.type, at: schema.reviews.createdAt, rating: schema.reviews.rating })
      .from(schema.reviews)
      .innerJoin(schema.stores, eq(schema.stores.id, schema.reviews.storeId))
      .where(and(eq(schema.reviews.userId, userId), gte(schema.reviews.createdAt, since)))
      .limit(MAX_SIGNALS)
      .all(),
  ]);
  return [
    ...orders.map((o) => ({ kind: "order" as const, ...o })),
    ...views.map((v) => ({ kind: "view" as const, ...v })),
    ...reviews.map((r) => ({ kind: "review" as const, ...r })),
  ];
}

async function activeOrderDeals(db: Db, userId: string): Promise<Set<string>> {
  const rows = await db
    .select({ dealId: schema.orders.dealId })
    .from(schema.orders)
    .where(and(eq(schema.orders.userId, userId), inArray(schema.orders.status, [...ACTIVE])))
    .all();
  return new Set(rows.map((r) => r.dealId));
}

/**
 * Số khách (trừ `excludeUser`) đã mua ở một trong `storeIds` và cũng mua ở quán khác, đếm theo quán khác đó (90 ngày).
 * Chỉ trả số đếm, không trả danh tính khách.
 */
async function coBuyers(db: Db, storeIds: string[], excludeUser: string | null, now: number): Promise<Map<string, number>> {
  if (storeIds.length === 0) return new Map();
  const since = historyCutoff(now);
  const o1 = alias(schema.orders, "o1");
  const o2 = alias(schema.orders, "o2");
  const conds = [
    inArray(o1.storeId, storeIds),
    inArray(o1.status, [...PURCHASED]),
    inArray(o2.status, [...PURCHASED]),
    gte(o1.createdAt, since),
    gte(o2.createdAt, since),
  ];
  if (excludeUser) conds.push(ne(o1.userId, excludeUser));
  const rows = await db
    .select({ storeId: o2.storeId, n: sql<number>`count(distinct ${o2.userId})` })
    .from(o1)
    .innerJoin(o2, and(eq(o2.userId, o1.userId), ne(o2.storeId, o1.storeId)))
    .where(and(...conds))
    .groupBy(o2.storeId)
    .all();
  return new Map(rows.map((r) => [r.storeId, Number(r.n)]));
}

/** Hồ sơ sở thích của khách, hoặc null nếu không được dùng dữ liệu cá nhân (BR-38). */
async function profileFor(db: Db, actor: Actor | null, now: number): Promise<Profile | null> {
  if (!(await personalizationAllowed(db, actor))) return null;
  return buildProfile(await personalSignals(db, actor!.id, now), now);
}

function toCandidate(d: PublicDeal, ratings: Ratings): Candidate {
  return {
    dealId: d.deal.id,
    storeId: d.store.id,
    storeType: d.store.type,
    price: d.deal.price,
    originalPrice: d.deal.originalPrice,
    qtyTotal: d.deal.qtyTotal,
    qtyRemaining: d.deal.qtyRemaining,
    pickupEnd: d.deal.pickupEnd,
    lat: d.store.lat,
    lng: d.store.lng,
    rating: ratings.get(d.store.id) ?? null,
  };
}

export type RecommendedDeal = PublicDeal & { reason: string };

/**
 * BR-39: "Gợi ý cho bạn" từ danh sách deal đang mở `deals` (đã đọc ở trang) và điểm đánh giá quán.
 * mode = "personal" khi dùng dữ liệu cá nhân, "popular" khi chỉ dùng tín hiệu chung.
 */
export async function recommendDeals(
  db: Db,
  actor: Actor | null,
  deals: PublicDeal[],
  ratings: Ratings,
  now: number,
): Promise<{ mode: "personal" | "popular"; items: RecommendedDeal[] }> {
  const profile = await profileFor(db, actor, now);
  let cobuy: Map<string, number> | undefined;
  let excludeDeals: Set<string> | undefined;
  if (profile && actor) {
    const favourites = [...profile.ordered].sort((a, b) => (profile.store.get(b) ?? 0) - (profile.store.get(a) ?? 0)).slice(0, 10);
    [cobuy, excludeDeals] = await Promise.all([coBuyers(db, favourites, actor.id, now), activeOrderDeals(db, actor.id)]);
  }
  const byId = new Map(deals.map((d) => [d.deal.id, d]));
  const r = recommendHome(
    deals.map((d) => toCandidate(d, ratings)),
    { now, profile, cobuy, excludeDeals },
  );
  return { mode: r.mode, items: r.items.map((x) => ({ ...byId.get(x.dealId)!, reason: x.reason })) };
}

/** BR-40: "Có thể bạn thích" dưới chi tiết deal `current`. */
export async function similarTo(db: Db, actor: Actor | null, current: PublicDeal, now: number): Promise<RecommendedDeal[]> {
  const deals = await listOpenDeals(db, {}, now);
  const others = deals.filter((d) => d.deal.id !== current.deal.id);
  if (others.length === 0) return [];
  const ratings = await activeStoreRatings(db);
  const profile = await profileFor(db, actor, now);
  const [cobuy, excludeDeals] = await Promise.all([
    coBuyers(db, [current.store.id], actor?.id ?? null, now),
    profile && actor ? activeOrderDeals(db, actor.id) : Promise.resolve(undefined),
  ]);
  const byId = new Map(others.map((d) => [d.deal.id, d]));
  const recs = similarDeals(
    toCandidate(current, ratings),
    others.map((d) => toCandidate(d, ratings)),
    { now, profile, cobuy, excludeDeals },
  );
  return recs.map((x) => ({ ...byId.get(x.dealId)!, reason: x.reason }));
}

// ───── BR-36, BR-37: bản đồ & tìm quán ─────

/** Điểm đánh giá của mọi quán active (một truy vấn GROUP BY, không giới hạn số quán). */
export async function activeStoreRatings(db: Db): Promise<Ratings> {
  const rows = await db
    .select({ storeId: schema.reviews.storeId, avg: avg(schema.reviews.rating), n: count() })
    .from(schema.reviews)
    .innerJoin(schema.stores, eq(schema.stores.id, schema.reviews.storeId))
    .where(eq(schema.stores.status, "active"))
    .groupBy(schema.reviews.storeId)
    .all();
  return new Map(rows.map((r) => [r.storeId, { avg: Math.round(Number(r.avg) * 10) / 10, count: r.n }]));
}

export type MapStore = {
  id: string;
  name: string;
  type: "bakery" | "cafe" | "rice";
  address: string;
  lat: number;
  lng: number;
  /** Số deal đang nhận đơn (BR-09). */
  openDeals: number;
  /** Giá thấp nhất trong các deal đang nhận đơn. */
  minPrice: number | null;
  rating: { avg: number; count: number } | null;
  /** BR-39: quán có deal nằm trong danh sách gợi ý. */
  recommended: boolean;
};

export type StoreSearch = { q?: string; type?: "bakery" | "cafe" | "rice"; open?: "1" };

/**
 * BR-36, BR-37: quán active cho trang bản đồ – kèm số deal đang mở, giá thấp nhất, đánh giá,
 * lọc theo loại / "chỉ quán đang có deal" / từ khóa (không dấu), và đánh dấu quán gợi ý (BR-39).
 */
export async function listMapStores(
  db: Db,
  actor: Actor | null,
  search: StoreSearch,
  now: number,
): Promise<{ stores: MapStore[]; total: number; mode: "personal" | "popular" }> {
  const [stores, deals, ratings] = await Promise.all([
    db
      .select({
        id: schema.stores.id,
        name: schema.stores.name,
        type: schema.stores.type,
        address: schema.stores.address,
        lat: schema.stores.lat,
        lng: schema.stores.lng,
        description: schema.stores.description,
      })
      .from(schema.stores)
      .where(eq(schema.stores.status, "active"))
      .orderBy(asc(schema.stores.name))
      .limit(500)
      .all(),
    listOpenDeals(db, {}, now),
    activeStoreRatings(db),
  ]);
  const rec = await recommendDeals(db, actor, deals, ratings, now);
  const recommended = new Set(rec.items.map((d) => d.store.id));
  const docs = stores.map((s) => {
    const own = deals.filter((d) => d.store.id === s.id);
    const store: MapStore = {
      id: s.id,
      name: s.name,
      type: s.type,
      address: s.address,
      lat: s.lat,
      lng: s.lng,
      openDeals: own.length,
      minPrice: own.length ? Math.min(...own.map((d) => d.deal.price)) : null,
      rating: ratings.get(s.id) ?? null,
      recommended: recommended.has(s.id),
    };
    const dealText = own.flatMap((d) => [d.deal.title, ...d.items.map((i) => i.name)]).join(" · ");
    return { ...store, description: s.description, dealText, store };
  });
  const filtered = docs.filter((s) => (!search.type || s.type === search.type) && (search.open !== "1" || s.openDeals > 0));
  return { stores: searchStores(filtered, search.q).map((d) => d.store), total: stores.length, mode: rec.mode };
}

// BR-38, BR-39, BR-40: lịch sử xem và gợi ý deal.
// Chấm điểm theo luật cố định (không phải AI dự báo – SPEC mục 18 #22); mỗi gợi ý kèm một lý do ngắn.
import { isClosingSoon } from "./deal";
import { distanceKm, formatDistance } from "./geo";
import { DAY, MINUTE } from "./time";

export type StoreType = "bakery" | "cafe" | "rice";

const TYPE_NAME: Record<StoreType, string> = { bakery: "tiệm bánh", cafe: "quán cà phê", rice: "quán cơm" };

export const REC = {
  /** BR-38: lịch sử xem lưu tối đa 90 ngày; BR-39: chỉ dùng tín hiệu trong 90 ngày. */
  windowMs: 90 * DAY,
  /** BR-39: tín hiệu giảm một nửa sau mỗi 14 ngày. */
  halfLifeMs: 14 * DAY,
  /** BR-38: cùng deal/quán trong một khung 30 phút chỉ tính 1 lượt. */
  viewBucketMs: 30 * MINUTE,
  /** BR-39: một đơn đã thanh toán nặng gấp 5 lượt xem; đánh giá ≥ 4 sao cộng thêm cho quán. */
  weight: { order: 5, view: 1, goodReview: 3 },
  homeMax: 6,
  similarMax: 4,
  perStoreMax: 2,
  /** BR-39: trang chủ chỉ hiện mục gợi ý khi có từ 4 deal đang mở. */
  homeMinOpenDeals: 4,
  /** BR-40: quán "gần quán này" trong bán kính 1 km. */
  nearKm: 1,
  /** Chỉ tính điểm đánh giá khi quán có từ 3 lượt. */
  minRatings: 3,
} as const;

/** BR-38: khung 30 phút của một lượt xem (cùng khung ⇒ chỉ tính 1 lượt). */
export function viewBucket(now: number): number {
  return Math.floor(now / REC.viewBucketMs);
}

/** BR-38: mốc cũ nhất còn được giữ / dùng để gợi ý. */
export function historyCutoff(now: number): number {
  return now - REC.windowMs;
}

/** BR-39: trang chủ chỉ hiện "Gợi ý cho bạn" khi không lọc/tìm và có từ 4 deal đang mở. */
export function showHomeRecommendations(openDeals: number, filtering: boolean): boolean {
  return !filtering && openDeals >= REC.homeMinOpenDeals;
}

export type Signal =
  | { kind: "order" | "view"; storeId: string; storeType: StoreType; at: number }
  | { kind: "review"; storeId: string; storeType: StoreType; at: number; rating: number };

export type Profile = {
  /** Độ thích từng quán (tổng trọng số đã giảm theo thời gian). */
  store: Map<string, number>;
  /** Độ thích từng loại quán. */
  type: Map<StoreType, number>;
  /** Quán khách đã mua (để chọn lý do "từng mua" thay vì "đã xem"). */
  ordered: Set<string>;
  /** Quán khách đánh giá ≤ 2 sao trong 90 ngày – không gợi ý. */
  blocked: Set<string>;
  /** Tổng trọng số; 0 ⇒ chưa có lịch sử. */
  total: number;
};

/** Hệ số theo tuổi tín hiệu: 1 lúc mới, 0,5 sau 14 ngày, 0,25 sau 28 ngày…; quá 90 ngày ⇒ 0. */
export function decay(ageMs: number): number {
  if (ageMs > REC.windowMs) return 0;
  return 0.5 ** (Math.max(0, ageMs) / REC.halfLifeMs);
}

export function buildProfile(signals: Signal[], now: number): Profile {
  const p: Profile = { store: new Map(), type: new Map(), ordered: new Set(), blocked: new Set(), total: 0 };
  const addStore = (id: string, w: number) => p.store.set(id, (p.store.get(id) ?? 0) + w);
  for (const s of signals) {
    const d = decay(now - s.at);
    if (d === 0) continue;
    if (s.kind === "review") {
      if (s.rating <= 2) p.blocked.add(s.storeId);
      else if (s.rating >= 4) {
        addStore(s.storeId, REC.weight.goodReview * d);
        p.total += REC.weight.goodReview * d;
      }
      continue;
    }
    const w = (s.kind === "order" ? REC.weight.order : REC.weight.view) * d;
    if (s.kind === "order") p.ordered.add(s.storeId);
    addStore(s.storeId, w);
    p.type.set(s.storeType, (p.type.get(s.storeType) ?? 0) + w);
    p.total += w;
  }
  return p;
}

/** Deal đang nhận đơn được đưa vào chấm điểm. */
export type Candidate = {
  dealId: string;
  storeId: string;
  storeType: StoreType;
  price: number;
  originalPrice: number;
  qtyTotal: number;
  qtyRemaining: number;
  pickupEnd: number;
  lat: number;
  lng: number;
  rating?: { avg: number; count: number } | null;
};

export type Recommendation = { dealId: string; storeId: string; reason: string; score: number };

type Part = { score: number; reason: string };
type Scored = Recommendation & { pickupEnd: number };

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const sold = (c: Candidate) => c.qtyTotal - c.qtyRemaining;
const discount = (c: Candidate) => 1 - c.price / c.originalPrice;

/** Phần điểm chung, không dùng dữ liệu cá nhân. `k` = hệ số của cả nhóm. */
function generalParts(c: Candidate, now: number, k = 1): Part[] {
  const rated = c.rating && c.rating.count >= REC.minRatings ? c.rating : null;
  return [
    { score: 2 * k * (c.qtyTotal > 0 ? clamp01(sold(c) / c.qtyTotal) : 0), reason: `Đã bán ${sold(c)}/${c.qtyTotal} suất` },
    { score: 1.5 * k * (rated ? clamp01((rated.avg - 3) / 2) : 0), reason: `Quán được chấm ${String(rated?.avg).replace(".", ",")}★` },
    { score: 1 * k * clamp01((discount(c) - 0.2) / 0.2), reason: `Giảm ${Math.round(discount(c) * 100)}%` },
    // "Sắp ngừng nhận đơn": cùng ngưỡng 2 giờ với hạn đặt trên thẻ deal.
    { score: isClosingSoon(c.pickupEnd, now) ? 1 * k : 0, reason: "Sắp ngừng nhận đơn" },
  ];
}

function personalParts(c: Candidate, p: Profile, k = 1): Part[] {
  const maxStore = Math.max(0, ...p.store.values());
  const typeTotal = [...p.type.values()].reduce((a, b) => a + b, 0);
  const storeAff = maxStore > 0 ? (p.store.get(c.storeId) ?? 0) / maxStore : 0;
  const typeShare = typeTotal > 0 ? (p.type.get(c.storeType) ?? 0) / typeTotal : 0;
  return [
    { score: 3 * k * storeAff, reason: p.ordered.has(c.storeId) ? "Bạn từng mua ở quán này" : "Bạn đã xem quán này gần đây" },
    { score: 2 * k * typeShare, reason: `Vì bạn thích ${TYPE_NAME[c.storeType]}` },
  ];
}

/** Điểm = tổng các phần; lý do = phần đóng góp nhiều nhất (không có ⇒ mức giảm). */
function toScored(c: Candidate, parts: Part[]): Scored {
  const score = parts.reduce((a, x) => a + x.score, 0);
  const best = parts.reduce<Part | null>((b, x) => (x.score > 0 && (!b || x.score > b.score) ? x : b), null);
  return {
    dealId: c.dealId,
    storeId: c.storeId,
    reason: best?.reason ?? `Giảm ${Math.round(discount(c) * 100)}%`,
    score: Math.round(score * 1000) / 1000,
    pickupEnd: c.pickupEnd,
  };
}

/** Lấy điểm cao trước (hòa ⇒ deal sắp hết giờ trước), mỗi quán tối đa `REC.perStoreMax` deal. */
function pickDiverse(items: Scored[], max: number): Recommendation[] {
  const sorted = [...items].sort((a, b) => b.score - a.score || a.pickupEnd - b.pickupEnd || a.dealId.localeCompare(b.dealId));
  const perStore = new Map<string, number>();
  const out: Recommendation[] = [];
  for (const it of sorted) {
    if (out.length >= max) break;
    const n = perStore.get(it.storeId) ?? 0;
    if (n >= REC.perStoreMax) continue;
    perStore.set(it.storeId, n + 1);
    out.push({ dealId: it.dealId, storeId: it.storeId, reason: it.reason, score: it.score });
  }
  return out;
}

const maxOf = (m?: Map<string, number>) => Math.max(0, ...(m?.values() ?? []));

export type HomeContext = {
  now: number;
  /** null ⇒ không được dùng dữ liệu cá nhân (chưa đăng nhập, không phải khách, đã tắt gợi ý – BR-38). */
  profile: Profile | null;
  /** storeId ⇒ số khách khác vừa mua ở quán quen của khách vừa mua ở quán này (90 ngày). */
  cobuy?: Map<string, number>;
  /** Deal khách đang có đơn pending_payment/paid. */
  excludeDeals?: Set<string>;
};

/** BR-39: "Gợi ý cho bạn" – tối đa 6 deal, tối đa 2 deal/quán; chưa có lịch sử ⇒ "Đang được đặt nhiều". */
export function recommendHome(cands: Candidate[], ctx: HomeContext): { mode: "personal" | "popular"; items: Recommendation[] } {
  const p = ctx.profile;
  const personal = !!p && p.total > 0;
  const maxCobuy = maxOf(ctx.cobuy);
  const scored = cands
    .filter((c) => !ctx.excludeDeals?.has(c.dealId) && !p?.blocked.has(c.storeId))
    .map((c) => {
      const parts = generalParts(c, ctx.now);
      if (personal && p) {
        parts.push(...personalParts(c, p));
        if (maxCobuy > 0) parts.push({ score: (1.5 * (ctx.cobuy!.get(c.storeId) ?? 0)) / maxCobuy, reason: "Khách cùng gu với bạn cũng mua ở đây" });
      }
      return toScored(c, parts);
    });
  return { mode: personal ? "personal" : "popular", items: pickDiverse(scored, REC.homeMax) };
}

export type SimilarContext = {
  now: number;
  profile: Profile | null;
  /** storeId ⇒ số khách đã mua ở quán của deal đang xem và cũng mua ở quán này (90 ngày). */
  cobuy?: Map<string, number>;
  excludeDeals?: Set<string>;
};

/** BR-40: "Có thể bạn thích" dưới chi tiết deal – tối đa 4 deal khác, tối đa 2 deal/quán. */
export function similarDeals(current: Candidate, cands: Candidate[], ctx: SimilarContext): Recommendation[] {
  const p = ctx.profile && ctx.profile.total > 0 ? ctx.profile : null;
  const maxCobuy = maxOf(ctx.cobuy);
  const scored = cands
    .filter((c) => c.dealId !== current.dealId && !ctx.excludeDeals?.has(c.dealId) && !ctx.profile?.blocked.has(c.storeId))
    .map((c) => {
      const parts: Part[] = [];
      if (c.storeId === current.storeId) {
        parts.push({ score: 1.5, reason: "Cùng quán" });
      } else {
        const km = distanceKm(current, c);
        if (km <= REC.nearKm) parts.push({ score: 1.5 * (1 - km / REC.nearKm), reason: `Cách quán này ${formatDistance(km)}` });
        if (maxCobuy > 0) parts.push({ score: (2 * (ctx.cobuy!.get(c.storeId) ?? 0)) / maxCobuy, reason: "Khách mua ở quán này cũng mua" });
        if (c.storeType === current.storeType) parts.push({ score: 1.5, reason: `Cũng là ${TYPE_NAME[c.storeType]}` });
      }
      if (p) parts.push(...personalParts(c, p, 0.5));
      parts.push(...generalParts(c, ctx.now, 0.5));
      return toScored(c, parts);
    });
  return pickDiverse(scored, REC.similarMax);
}

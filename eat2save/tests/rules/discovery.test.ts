import { describe, expect, it } from "vitest";
import { distanceKm, formatDistance } from "../../src/lib/rules/geo";
import { LOCAL_NAME, OPENFREEMAP_STYLE, mapSource, preferLocalNames } from "../../src/lib/rules/map";
import {
  buildProfile,
  decay,
  historyCutoff,
  recommendHome,
  REC,
  showHomeRecommendations,
  similarDeals,
  viewBucket,
  type Candidate,
  type Signal,
} from "../../src/lib/rules/recommend";
import { filterByQuery, foldVi, makeMatcher, searchStores } from "../../src/lib/rules/search";
import { DAY, HOUR, MINUTE } from "../../src/lib/rules/time";

const NOW = Date.UTC(2026, 11, 2, 9, 0); // 16:00 giờ VN

function cand(id: string, storeId: string, opts: Partial<Candidate> = {}): Candidate {
  return {
    dealId: id,
    storeId,
    storeType: "bakery",
    price: 25000,
    originalPrice: 31250, // giảm đúng 20%
    qtyTotal: 10,
    qtyRemaining: 10,
    pickupEnd: NOW + 6 * HOUR,
    lat: 21.0136,
    lng: 105.5269,
    rating: null,
    ...opts,
  };
}

describe("Tìm kiếm không dấu – BR-36", () => {
  it("BR-36 bỏ dấu, đ thành d, không phân biệt hoa thường", () => {
    expect(foldVi("Bánh Mì Đường Phố")).toBe("banh mi duong pho");
    expect(foldVi("CÀ PHÊ MUỐI")).toBe("ca phe muoi");
    const m = makeMatcher("banh mi")!;
    expect(m("Bánh mì hoa cúc")).toBe(true);
    expect(makeMatcher("DUONG 21")!("Đường 21, Tân Xã")).toBe(true);
  });

  it("BR-36 mọi từ phải khớp, mỗi từ khớp đầu một từ (gõ 'mi' không khớp 'tiệm')", () => {
    const m = makeMatcher("mi")!;
    expect(m("Combo S tiệm bánh")).toBe(false);
    expect(m("Bánh mì thịt")).toBe(true);
    expect(makeMatcher("an an")!("Bánh ngọt")).toBe(false);
    expect(makeMatcher("an an")!("Tiệm bánh An An")).toBe(true);
    expect(makeMatcher("banh pho")!("Bánh mì", "Hòa Lạc")).toBe(false);
    expect(makeMatcher("banh lac")!("Bánh mì", "Hòa Lạc")).toBe(true);
  });

  it("BR-36 từ khóa rỗng ⇒ không lọc; chỉ toàn ký tự đặc biệt ⇒ không có kết quả", () => {
    expect(makeMatcher("   ")).toBeNull();
    const items = ["Bánh mì", "Cà phê muối", "1 suất"];
    expect(filterByQuery(items, "", (x) => [x])).toEqual(items);
    for (const q of ["%", "_", "' OR '1'='1", "'; --"]) {
      expect(filterByQuery(items, q, (x) => [x])).toEqual([]);
    }
  });

  it("BR-36 tìm quán: khớp tên trước, rồi quán đang có deal, rồi theo tên; khớp cả món trong deal", () => {
    const stores = [
      { id: "a", name: "Cà phê Gió", address: "Đường 21", description: "Bánh ngọt kèm cà phê", dealText: "", openDeals: 0 },
      { id: "b", name: "Tiệm bánh Mộc", address: "Khu CNC", description: "Croissant", dealText: "", openDeals: 0 },
      { id: "c", name: "Cơm nhà Bà Tư", address: "Chợ Hòa Lạc", description: "", dealText: "Combo M: 1 bánh flan", openDeals: 2 },
      { id: "d", name: "Bánh cuốn Thạch Thất", address: "Liên Quan", description: "", dealText: "", openDeals: 1 },
    ];
    expect(searchStores(stores, "banh").map((s) => s.id)).toEqual(["d", "b", "c", "a"]);
    expect(searchStores(stores, "flan").map((s) => s.id)).toEqual(["c"]);
    expect(searchStores(stores, "").map((s) => s.id)).toEqual(["d", "c", "a", "b"]);
    expect(searchStores(stores, "pizza")).toEqual([]);
  });
});

describe("Khoảng cách", () => {
  it("BR-37 khoảng cách giữa hai tọa độ và cách hiển thị", () => {
    const fpt = { lat: 21.0136, lng: 105.5269 };
    expect(distanceKm(fpt, fpt)).toBe(0);
    const d = distanceKm(fpt, { lat: 21.0066, lng: 105.5334 });
    expect(d).toBeGreaterThan(0.9);
    expect(d).toBeLessThan(1.1);
    expect(formatDistance(0.347)).toBe("350 m");
    expect(formatDistance(0.001)).toBe("10 m");
    expect(formatDistance(1.25)).toBe("1,3 km");
  });
});

describe("Nguồn bản đồ – BR-37", () => {
  it("BR-37 có Map Key Goong thì vẽ bằng Goong, chưa có key thì dùng OpenFreeMap", () => {
    const goong = mapSource("  abc 123  ");
    expect(goong).toEqual({ provider: "goong", key: "abc 123", styleUrl: "https://tiles.goong.io/assets/goong_map_web.json?api_key=abc%20123" });
    for (const empty of [null, undefined, "", "   "]) expect(mapSource(empty)).toEqual({ provider: "openfreemap", styleUrl: OPENFREEMAP_STYLE });
  });

  it("BR-37 nhãn bản đồ OpenFreeMap ưu tiên tên tiếng Việt, giữ nguyên nhãn số hiệu đường", () => {
    const enFirst = ["coalesce", ["get", "name_en"], ["get", "name"]];
    const ref = ["to-string", ["get", "ref"]];
    const place = { id: "place", layout: { "text-field": enFirst, "text-size": 12 } };
    const style = { version: 8, layers: [place, { id: "road-shield", layout: { "text-field": ref } }, { id: "water" }] };
    const out = preferLocalNames(style);
    expect(out.layers[0]!.layout).toEqual({ "text-field": LOCAL_NAME, "text-size": 12 });
    expect(out.layers[1]!.layout).toEqual({ "text-field": ref });
    expect(out.layers[2]).toEqual({ id: "water" });
    expect(out.version).toBe(8);
    expect(place.layout["text-field"]).toBe(enFirst); // không sửa style gốc
  });
});

describe("Lịch sử xem – BR-38", () => {
  it("BR-38 cùng khung 30 phút chỉ tính 1 lượt; lịch sử giữ 90 ngày", () => {
    const start = Math.floor(NOW / (30 * MINUTE)) * 30 * MINUTE;
    expect(viewBucket(start)).toBe(viewBucket(start + 29 * MINUTE));
    expect(viewBucket(start)).not.toBe(viewBucket(start + 30 * MINUTE));
    expect(historyCutoff(NOW)).toBe(NOW - 90 * DAY);
  });
});

describe("Gợi ý cho bạn – BR-39", () => {
  it("BR-39 tín hiệu giảm một nửa sau 14 ngày, quá 90 ngày bị bỏ; đơn nặng gấp 5 lượt xem", () => {
    expect(decay(0)).toBe(1);
    expect(decay(14 * DAY)).toBeCloseTo(0.5);
    expect(decay(91 * DAY)).toBe(0);
    const sig: Signal[] = [
      { kind: "order", storeId: "s1", storeType: "cafe", at: NOW },
      { kind: "view", storeId: "s2", storeType: "rice", at: NOW },
      { kind: "view", storeId: "s3", storeType: "rice", at: NOW - 100 * DAY },
    ];
    const p = buildProfile(sig, NOW);
    expect(p.store.get("s1")).toBe(5);
    expect(p.store.get("s2")).toBe(1);
    expect(p.store.has("s3")).toBe(false);
    expect(p.type.get("cafe")).toBe(5);
    expect(p.ordered.has("s1")).toBe(true);
    expect(p.total).toBe(6);
  });

  it("BR-39 ưu tiên quán khách từng mua, kèm lý do; khách giống mình cũng mua được cộng điểm", () => {
    const profile = buildProfile([{ kind: "order", storeId: "fav", storeType: "cafe", at: NOW - DAY }], NOW);
    const cands = [
      cand("d1", "other", { storeType: "rice" }),
      cand("d2", "fav", { storeType: "cafe" }),
      cand("d3", "cafe2", { storeType: "cafe" }),
      cand("d4", "co", { storeType: "rice" }),
    ];
    const r = recommendHome(cands, { now: NOW, profile, cobuy: new Map([["co", 3]]) });
    expect(r.mode).toBe("personal");
    expect(r.items.map((x) => x.dealId)).toEqual(["d2", "d3", "d4", "d1"]);
    expect(r.items[0]!.reason).toBe("Bạn từng mua ở quán này");
    expect(r.items[1]!.reason).toBe("Vì bạn thích quán cà phê");
    expect(r.items[2]!.reason).toBe("Khách cùng gu với bạn cũng mua ở đây");
  });

  it("BR-39 tối đa 6 deal, tối đa 2 deal/quán; bỏ deal đang có đơn và quán bị đánh giá ≤ 2 sao", () => {
    const profile = buildProfile(
      [
        { kind: "order", storeId: "s1", storeType: "bakery", at: NOW },
        { kind: "review", storeId: "bad", storeType: "bakery", at: NOW, rating: 2 },
      ],
      NOW,
    );
    const cands = [
      ...["a", "b", "c", "d"].map((x) => cand(`s1-${x}`, "s1")),
      ...["a", "b"].map((x) => cand(`bad-${x}`, "bad")),
      ...["s2", "s3", "s4", "s5"].map((s) => cand(`${s}-a`, s)),
    ];
    const r = recommendHome(cands, { now: NOW, profile, excludeDeals: new Set(["s1-a"]) });
    expect(r.items).toHaveLength(6);
    expect(r.items.filter((x) => x.storeId === "s1")).toHaveLength(2);
    expect(r.items.some((x) => x.dealId === "s1-a")).toBe(false);
    expect(r.items.some((x) => x.storeId === "bad")).toBe(false);
  });

  it("BR-39 chưa có lịch sử hoặc không được dùng dữ liệu cá nhân ⇒ gợi ý chung 'Đang được đặt nhiều'", () => {
    const cands = [
      cand("quiet", "s1"),
      cand("hot", "s2", { qtyRemaining: 2 }),
      cand("rated", "s3", { rating: { avg: 4.8, count: 12 } }),
      cand("soon", "s4", { pickupEnd: NOW + 2 * HOUR }),
    ];
    for (const profile of [null, buildProfile([], NOW)]) {
      const r = recommendHome(cands, { now: NOW, profile, cobuy: new Map([["s1", 9]]) });
      expect(r.mode).toBe("popular");
      expect(r.items.map((x) => x.dealId)).toEqual(["hot", "rated", "soon", "quiet"]);
      expect(r.items.map((x) => x.reason)).toEqual(["Đã bán 8/10 suất", "Quán được chấm 4,8★", "Sắp ngừng nhận đơn", "Giảm 20%"]);
    }
  });

  it("BR-39 trang chủ chỉ hiện mục gợi ý khi không lọc và có từ 4 deal", () => {
    expect(REC.homeMinOpenDeals).toBe(4);
    expect(showHomeRecommendations(4, false)).toBe(true);
    expect(showHomeRecommendations(3, false)).toBe(false);
    expect(showHomeRecommendations(10, true)).toBe(false);
  });
});

describe("Có thể bạn thích – BR-40", () => {
  it("BR-40 không gồm deal đang xem; ưu tiên khách cũng mua, cùng loại, quán gần; tối đa 4", () => {
    const here = { lat: 21.0136, lng: 105.5269 };
    const current = cand("cur", "home", { ...here });
    const cands = [
      current,
      cand("same", "home", { ...here }),
      cand("cobuy", "far1", { storeType: "rice", lat: 21.06, lng: 105.6 }),
      cand("near", "n1", { storeType: "rice", lat: 21.0146, lng: 105.5269 }),
      cand("type", "far2", { lat: 21.06, lng: 105.6 }),
      cand("none", "far3", { storeType: "cafe", lat: 21.06, lng: 105.6 }),
    ];
    const r = similarDeals(current, cands, { now: NOW, profile: null, cobuy: new Map([["far1", 4]]) });
    expect(r).toHaveLength(4);
    expect(r.some((x) => x.dealId === "cur")).toBe(false);
    expect(r.map((x) => x.dealId)).toEqual(["cobuy", "same", "type", "near"]);
    expect(r.map((x) => x.reason)).toEqual(["Khách mua ở quán này cũng mua", "Cùng quán", "Cũng là tiệm bánh", "Cách quán này 110 m"]);
  });
});

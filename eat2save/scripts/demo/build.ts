// Dựng câu SQL cho bộ quán thử ở Hòa Lạc – dùng chung cho `npm run db:seed` (local) và `npm run demo:remote` (trang thật).
// Mọi deal được kiểm lại bằng chính luật của app (BR-06 giá, BR-07 combo, BR-08 khung giờ) trước khi ghi.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { checkComboItems, checkPickupWindow } from "../../src/lib/rules/deal";
import { COMBO_PRICES, checkDiscount } from "../../src/lib/rules/pricing";
import { DAY, MINUTE, vnDayStart } from "../../src/lib/rules/time";
import { HOA_LAC, MERCHANTS, type DemoDeal, type DemoStore } from "./hoalac";

export const IMAGES_DIR = "scripts/demo/images";

type Value = string | number | boolean | null;

export function q(v: Value): string {
  if (v === null) return "NULL";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "1" : "0";
  return `'${v.replace(/'/g, "''")}'`;
}

export function insert(table: string, row: Record<string, Value>, orIgnore = false): string {
  const cols = Object.keys(row);
  return `INSERT${orIgnore ? " OR IGNORE" : ""} INTO ${table} (${cols.join(", ")}) VALUES (${cols.map((c) => q(row[c]!)).join(", ")});`;
}

/** INSERT; trùng `id` thì chỉ cập nhật các cột `update` (phần còn lại – ví dụ trạng thái admin đã duyệt – giữ nguyên). */
export function upsert(table: string, row: Record<string, Value>, update: string[]): string {
  return insert(table, row).replace(/;$/, ` ON CONFLICT(id) DO UPDATE SET ${update.map((c) => `${c} = excluded.${c}`).join(", ")};`);
}

/** UUID cố định theo tên (dạng v5, qua được z.string().uuid()) ⇒ chạy lại không sinh bản trùng. */
export function stableUuid(name: string): string {
  const h = createHash("sha1").update(`eat2save-demo:${name}`).digest();
  h[6] = (h[6]! & 0x0f) | 0x50;
  h[8] = (h[8]! & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

/** Mã giới thiệu cố định theo tên, cùng bảng chữ với mã thật. */
export function stableRefCode(name: string): string {
  const h = createHash("sha1").update(`eat2save-demo-ref:${name}`).digest();
  return Array.from(h.subarray(0, 8), (x) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x % 32]).join("");
}

export type Img = { key: string; file: string };

/** Ảnh trong scripts/demo/images. Khóa R2 = md5 nội dung: vẽ lại ảnh ⇒ khóa mới (vì /img cho cache vĩnh viễn). */
export function imageFor(prefix: "deal" | "store", slug: string): Img {
  const file = `${IMAGES_DIR}/${slug}.webp`;
  if (!existsSync(file)) throw new Error(`Thiếu ảnh ${file} – chạy "npm run demo:images" trước.`);
  return { key: `${prefix}/${createHash("md5").update(readFileSync(file)).digest("hex")}.webp`, file };
}

const round5 = (ms: number) => Math.ceil(ms / (5 * MINUTE)) * 5 * MINUTE;

/** Khung lấy hàng theo `startIn`/`hours`, bó vào trong hôm nay (00:00–23:59 giờ VN) như BR-08 yêu cầu. */
export function pickupWindow(now: number, d: Pick<DemoDeal, "startIn" | "hours">): { start: number; end: number } {
  const dayStart = vnDayStart(now);
  const dayEnd = dayStart + DAY - MINUTE;
  const end = Math.min(round5(now + d.startIn * MINUTE) + Math.round(d.hours * 60) * MINUTE, dayEnd);
  const start = Math.max(dayStart, Math.min(round5(now + d.startIn * MINUTE), end - 30 * MINUTE));
  return { start, end };
}

export const dealPrice = (d: DemoDeal): number => (d.kind === "combo" ? COMBO_PRICES[d.size!] : d.price!);

/** Kiểm một deal theo luật của app. Trả về lỗi (chuỗi) hoặc null nếu hợp lệ. */
export function checkDeal(d: DemoDeal, now: number): string | null {
  if (d.kind === "combo") {
    if (!d.size || d.price !== undefined) return "combo phải có size và không tự đặt giá (giá theo S/M/L)";
    const items = checkComboItems((d.items ?? []).map(([name, quantity]) => ({ name, quantity })));
    if (!items.ok) return items.message;
  } else if (d.size || d.price === undefined) return "món lẻ phải có giá và không có size";
  const price = checkDiscount(dealPrice(d), d.original);
  if (!price.ok) return price.message;
  const { start, end } = pickupWindow(now, d);
  const win = checkPickupWindow(now, start, end);
  return win.ok ? null : win.message;
}

/** Ngày VN dạng YYYY-MM-DD – deal mỗi ngày một bộ ID mới. */
export const vnDate = (now: number) => new Date(vnDayStart(now) + 7 * 3_600_000).toISOString().slice(0, 10);

const ascii = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");

export type BuildResult = { sql: string[]; images: Img[]; deals: number; skipped: string[] };

/**
 * Câu INSERT cho quán + deal + món trong combo. `ownerId(key)` trả về id chủ quán (local: tài khoản chuquanN, trang thật: tài khoản demo).
 * `orIgnore` = true cho trang thật: chạy lại trong ngày không trùng, sang ngày mới thì thêm bộ deal mới;
 * quán đã có thì cập nhật địa chỉ, tọa độ, mô tả theo dữ liệu trong hoalac.ts.
 */
export function buildHoaLac(opts: { now: number; ownerId: (key: string) => string; orIgnore: boolean; stores?: DemoStore[] }): BuildResult {
  const { now, ownerId, orIgnore } = opts;
  const out: BuildResult = { sql: [], images: [], deals: 0, skipped: [] };
  const seen = new Set<string>();
  const addImg = (img: Img) => {
    if (!seen.has(img.key)) (seen.add(img.key), out.images.push(img));
    return img.key;
  };
  const day = vnDate(now);

  (opts.stores ?? HOA_LAC).forEach((s, i) => {
    const storeId = stableUuid(`store:${s.slug}`);
    const cover = s.deals[0] ? addImg(imageFor("store", s.deals[0].slug)) : null;
    const row = {
      id: storeId,
      owner_id: ownerId(s.owner),
      name: s.name,
      type: s.type,
      address: `${s.address}, Thạch Thất, Hà Nội`,
      lat: s.lat,
      lng: s.lng,
      // Số 012… 10 chữ số không còn được cấp (đầu 012 đã chuyển sang 07x/08x từ 2018) ⇒ không trúng máy người thật.
      phone: `0123456${String(i + 1).padStart(3, "0")}`,
      image_key: cover,
      description: s.desc,
      bank_name: "MB Bank",
      bank_account: `99990000${String(i + 1).padStart(4, "0")}`,
      bank_holder: ascii(s.name).toUpperCase(),
      tax_type: "household",
      status: s.status ?? "active",
      cancel_count: 0,
      created_at: now - 14 * DAY,
      approved_at: s.status === "pending" ? null : now - 13 * DAY,
    };
    out.sql.push(orIgnore ? upsert("stores", row, ["address", "lat", "lng", "description"]) : insert("stores", row));

    for (const d of s.deals) {
      const err = checkDeal(d, now);
      if (err) {
        out.skipped.push(`${s.name} – ${d.title}: ${err}`);
        continue;
      }
      const dealId = stableUuid(`deal:${d.slug}:${day}`);
      const { start, end } = pickupWindow(now, d);
      out.sql.push(
        insert(
          "deals",
          {
            id: dealId,
            store_id: storeId,
            kind: d.kind,
            size: d.size ?? null,
            title: d.title,
            price: dealPrice(d),
            original_price: d.original,
            qty_total: d.qty,
            qty_remaining: d.qty,
            pickup_start: start,
            pickup_end: end,
            image_key: addImg(imageFor("deal", d.slug)),
            allergy_note: d.note ?? "",
            status: "open",
            created_at: now,
            closed_at: null,
          },
          orIgnore,
        ),
      );
      (d.items ?? []).forEach(([name, quantity], position) =>
        out.sql.push(insert("deal_items", { id: stableUuid(`item:${dealId}:${position}`), deal_id: dealId, name, quantity, position }, orIgnore)),
      );
      out.deals++;
    }
  });
  return out;
}

/** Chủ quán theo thứ tự trong MERCHANTS (local: chuquan1 = MERCHANTS[0]…). */
export { MERCHANTS };

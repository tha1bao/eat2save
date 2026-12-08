// Sinh dữ liệu demo cho D1 local: ghi ra .wrangler/seed.sql rồi `wrangler d1 execute --local` chạy file đó.
// CHỈ dùng cho local. Không chạy lên production.
import { hashPassword } from "better-auth/crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { DAY, vnDayStart } from "../src/lib/rules/time";

const now = Date.now();
const MIN = 60_000;
const round5 = (ms: number) => Math.ceil(ms / (5 * MIN)) * 5 * MIN;
// BR-08: khung lấy hàng phải nằm trong hôm nay (giờ VN), kết thúc muộn nhất 23:59.
const DAY_END = vnDayStart(now) + DAY - MIN;

function q(v: string | number | null | boolean): string {
  if (v === null) return "NULL";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "1" : "0";
  return `'${v.replace(/'/g, "''")}'`;
}
function insert(table: string, row: Record<string, string | number | null | boolean>): string {
  const cols = Object.keys(row);
  return `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map((c) => q(row[c]!)).join(", ")});`;
}

const sql: string[] = [
  "PRAGMA foreign_keys = OFF;",
  ...[
    "user_views", "user_prefs",
    "points_ledger", "referrals", "reviews", "complaints", "refunds", "manual_transactions", "sepay_transactions",
    "payout_adjustments", "payout_periods", "orders", "deal_items", "deals", "stores", "email_outbox", "rate_limits",
    "settings", "session", "account", "verification", "user",
  ].map((t) => `DELETE FROM ${t};`),
];

const uuid = () => crypto.randomUUID();
const refCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x % 32]).join("");

async function user(email: string, name: string, role: "customer" | "merchant" | "admin", password: string) {
  const uid = uuid();
  sql.push(
    insert("user", {
      id: uid, name, email, email_verified: true, image: null, created_at: now, updated_at: now,
      role, phone: null, referral_code: refCode(), referred_by: null,
    }),
    insert("account", {
      id: uuid(), account_id: uid, provider_id: "credential", user_id: uid, access_token: null, refresh_token: null,
      id_token: null, access_token_expires_at: null, refresh_token_expires_at: null, scope: null,
      password: await hashPassword(password), created_at: now, updated_at: now,
    }),
  );
  return uid;
}

type StoreSeed = { name: string; type: "bakery" | "cafe" | "rice"; address: string; lat: number; lng: number; desc: string; status?: string };
function store(owner: string, s: StoreSeed) {
  const sid = uuid();
  sql.push(
    insert("stores", {
      id: sid, owner_id: owner, name: s.name, type: s.type, address: s.address, lat: s.lat, lng: s.lng,
      phone: "0912345678", image_key: null, description: s.desc, bank_name: "MB Bank", bank_account: "0123456789",
      bank_holder: s.name.toUpperCase(), tax_type: "household", status: s.status ?? "active", cancel_count: 0,
      created_at: now - 7 * 24 * 60 * MIN, approved_at: s.status === "pending" ? null : now - 6 * 24 * 60 * MIN,
    }),
  );
  return sid;
}

type DealSeed = { kind: "combo" | "item"; size?: "S" | "M" | "L"; title: string; price: number; original: number; qty: number; startIn: number; hours: number; items?: [string, number][]; note?: string };
function deal(storeId: string, d: DealSeed) {
  const did = uuid();
  const end = Math.min(round5(now + d.startIn * MIN) + d.hours * 60 * MIN, DAY_END);
  const start = Math.min(round5(now + d.startIn * MIN), end - 30 * MIN);
  sql.push(
    insert("deals", {
      id: did, store_id: storeId, kind: d.kind, size: d.size ?? null, title: d.title, price: d.price,
      original_price: d.original, qty_total: d.qty, qty_remaining: d.qty, pickup_start: start,
      pickup_end: end, image_key: null, allergy_note: d.note ?? "", status: "open",
      created_at: now, closed_at: null,
    }),
  );
  (d.items ?? []).forEach(([name, quantity], i) => sql.push(insert("deal_items", { id: uuid(), deal_id: did, name, quantity, position: i })));
}

async function main() {
  await user("admin@eat2save.local", "Admin E2S", "admin", "Admin@12345");
  await user("khach@eat2save.local", "Khách Demo", "customer", "Khach@12345");
  const m1 = await user("chuquan1@eat2save.local", "Chị An (2 quán)", "merchant", "Quan@12345");
  const m2 = await user("chuquan2@eat2save.local", "Anh Mộc", "merchant", "Quan@12345");
  const m3 = await user("chuquan3@eat2save.local", "Chị Gió", "merchant", "Quan@12345");
  const m4 = await user("chuquan4@eat2save.local", "Bà Tư", "merchant", "Quan@12345");
  const m5 = await user("chuquan5@eat2save.local", "Anh Hòa", "merchant", "Quan@12345");
  const m6 = await user("chuquan6@eat2save.local", "Quán mới chờ duyệt", "merchant", "Quan@12345");

  const b1 = store(m1, { name: "Tiệm bánh An An", type: "bakery", address: "Thôn 3, Thạch Hòa, Thạch Thất", lat: 21.0129, lng: 105.5248, desc: "Bánh mì, bánh ngọt nướng mỗi sáng." });
  const c1 = store(m1, { name: "Cà phê An An", type: "cafe", address: "Thôn 3, Thạch Hòa, Thạch Thất", lat: 21.0131, lng: 105.5252, desc: "Cà phê muối, trà trái cây." });
  const b2 = store(m2, { name: "Tiệm bánh Mộc", type: "bakery", address: "Khu CNC Hòa Lạc", lat: 21.0066, lng: 105.5334, desc: "Bánh mì hoa cúc, croissant bơ Pháp." });
  const c2 = store(m3, { name: "Cà phê Gió", type: "cafe", address: "Đường 21, Tân Xã", lat: 21.0215, lng: 105.5181, desc: "Không gian mở, bánh ngọt kèm cà phê." });
  const r1 = store(m4, { name: "Cơm nhà Bà Tư", type: "rice", address: "Chợ Hòa Lạc", lat: 21.0182, lng: 105.5306, desc: "Cơm gia đình nấu trong ngày." });
  const r2 = store(m5, { name: "Cơm văn phòng Hòa Lạc", type: "rice", address: "Gần ĐH FPT", lat: 21.0136, lng: 105.5269, desc: "Cơm hộp, cơm sườn, cơm gà." });
  store(m6, { name: "Bánh cuốn Thạch Thất", type: "rice", address: "Thị trấn Liên Quan", lat: 21.0567, lng: 105.5481, desc: "Đang chờ admin duyệt.", status: "pending" });

  deal(b1, { kind: "combo", size: "S", title: "Combo S tiệm bánh An An", price: 25000, original: 35000, qty: 5, startIn: 30, hours: 4, items: [["Bánh mì bơ sữa", 2], ["Bánh su kem", 2]] });
  deal(b1, { kind: "combo", size: "M", title: "Combo M tiệm bánh An An", price: 35000, original: 50000, qty: 3, startIn: 30, hours: 4, items: [["Bánh mì bơ sữa", 2], ["Bánh bông lan", 1], ["Bánh su kem", 3]], note: "Có sữa, trứng, gluten" });
  deal(c1, { kind: "item", title: "Cà phê muối size L", price: 15000, original: 22000, qty: 10, startIn: 15, hours: 6 });
  deal(b2, { kind: "item", title: "Croissant bơ Pháp", price: 18000, original: 28000, qty: 8, startIn: 45, hours: 3, note: "Có bơ, gluten" });
  deal(b2, { kind: "combo", size: "L", title: "Combo L tiệm bánh Mộc", price: 45000, original: 65000, qty: 2, startIn: 60, hours: 3, items: [["Bánh mì hoa cúc", 1], ["Croissant", 2], ["Bánh tart trứng", 2]] });
  deal(c2, { kind: "combo", size: "S", title: "Combo S cà phê Gió", price: 25000, original: 36000, qty: 4, startIn: 20, hours: 5, items: [["Bạc xỉu", 1], ["Bánh tiramisu", 1]] });
  deal(r1, { kind: "combo", size: "M", title: "Combo M cơm nhà Bà Tư", price: 35000, original: 48000, qty: 6, startIn: 30, hours: 3, items: [["Cơm trắng", 1], ["Thịt kho trứng", 1], ["Rau muống xào", 1], ["Canh", 1]] });
  deal(r2, { kind: "item", title: "Cơm sườn nướng", price: 28000, original: 40000, qty: 7, startIn: 40, hours: 3 });
  deal(r2, { kind: "combo", size: "L", title: "Combo L cơm văn phòng", price: 45000, original: 62000, qty: 3, startIn: 40, hours: 3, items: [["Cơm gà xối mỡ", 1], ["Cơm sườn", 1], ["Trà đá", 2]] });

  sql.push("PRAGMA foreign_keys = ON;");
  mkdirSync(".wrangler", { recursive: true });
  writeFileSync(".wrangler/seed.sql", sql.join("\n") + "\n");
  process.stdout.write(
    [
      "Đã tạo .wrangler/seed.sql. Tài khoản demo (đã xác minh email):",
      "  admin@eat2save.local   / Admin@12345",
      "  khach@eat2save.local   / Khach@12345",
      "  chuquan1@eat2save.local / Quan@12345  (2 quán: Tiệm bánh An An + Cà phê An An)",
      "  chuquan2..6@eat2save.local / Quan@12345 (chuquan6 có quán đang chờ duyệt)",
      "",
    ].join("\n"),
  );
  if (DAY_END - now < 90 * MIN) {
    process.stdout.write(
      "⚠️  Đã gần nửa đêm (giờ VN): khung lấy hàng phải kết thúc trước 23:59 (BR-08) nên deal demo có thể đã ngừng nhận đơn (BR-09). Chạy lại seed sau 0:00 hoặc vào ban ngày.\n",
    );
  }
}

void main();

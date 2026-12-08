// Sinh dữ liệu demo cho D1 local: ghi ra .wrangler/seed.sql (+ danh sách ảnh .wrangler/seed-r2.json) rồi
// `wrangler d1 execute --local` và `wrangler r2 bulk put --local` nạp vào. Quán + món: bộ Hòa Lạc trong scripts/demo/hoalac.ts.
// CHỈ dùng cho local. Không chạy lên production (trang thật dùng `npm run demo:remote`, chỉ thêm, không xóa).
import { hashPassword } from "better-auth/crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { DAY, MINUTE, vnDayStart } from "../src/lib/rules/time";
import { HOA_LAC } from "./demo/hoalac";
import { buildHoaLac, insert, MERCHANTS } from "./demo/build";

const now = Date.now();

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

async function main() {
  await user("admin@eat2save.local", "Admin E2S", "admin", "Admin@12345");
  await user("khach@eat2save.local", "Khách Demo", "customer", "Khach@12345");
  // chuquan1 = MERCHANTS[0] (chủ 2 quán), …, chuquan12 = quán chờ duyệt.
  const owners = new Map<string, string>();
  for (const [i, m] of MERCHANTS.entries()) owners.set(m.key, await user(`chuquan${i + 1}@eat2save.local`, m.name, "merchant", "Quan@12345"));

  const built = buildHoaLac({ now, ownerId: (k) => owners.get(k)!, orIgnore: false });
  sql.push(...built.sql, "PRAGMA foreign_keys = ON;");

  mkdirSync(".wrangler", { recursive: true });
  writeFileSync(".wrangler/seed.sql", sql.join("\n") + "\n");
  writeFileSync(".wrangler/seed-r2.json", JSON.stringify(built.images.map((i) => ({ key: i.key, file: resolve(i.file) })), null, 1));

  const storesOf = (key: string) => HOA_LAC.filter((s) => s.owner === key).map((s) => s.name).join(" + ");
  const lines = [
    `Đã tạo .wrangler/seed.sql: ${HOA_LAC.length} quán quanh Hòa Lạc, ${built.deals} deal hôm nay, ${built.images.length} ảnh. Tài khoản demo (đã xác minh email):`,
    "  admin@eat2save.local    / Admin@12345",
    "  khach@eat2save.local    / Khach@12345",
    ...MERCHANTS.map((m, i) => `  chuquan${i + 1}@eat2save.local${i < 9 ? " " : ""} / Quan@12345  ${storesOf(m.key)}`),
  ];
  if (built.skipped.length) lines.push("", "⚠️  Bỏ qua (không hợp lệ lúc này):", ...built.skipped.map((s) => `  - ${s}`));
  process.stdout.write(lines.join("\n") + "\n");
  if (vnDayStart(now) + DAY - MINUTE - now < 90 * MINUTE) {
    process.stdout.write(
      "⚠️  Đã gần nửa đêm (giờ VN): khung lấy hàng phải kết thúc trước 23:59 (BR-08) nên deal demo có thể đã ngừng nhận đơn (BR-09). Chạy lại seed sau 0:00 hoặc vào ban ngày.\n",
    );
  }
}

void main();

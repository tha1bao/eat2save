// Nạp bộ quán thử Hòa Lạc lên TRANG THẬT (D1 + R2 production). Chỉ THÊM, không xóa gì:
//   - 12 chủ quán demo: email @demo.eat2save.invalid, KHÔNG có mật khẩu ⇒ không ai đăng nhập được bằng các tài khoản này
//   - 13 quán (1 quán chờ duyệt để thử luồng duyệt) + ảnh món lên R2; quán demo đã có thì chỉ cập nhật địa chỉ, tọa độ, mô tả
//   - deal cho HÔM NAY: ID theo ngày ⇒ chạy lại trong ngày không trùng; sang ngày mới chạy lại để có deal mới
// Chạy: npm run demo:remote -- --yes   (không có --yes thì chỉ in ra sẽ làm gì)
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { HOA_LAC } from "./demo/hoalac";
import { buildHoaLac, insert, MERCHANTS, stableRefCode, stableUuid, vnDate } from "./demo/build";

const BUCKET = "eat2save-images"; // r2_buckets[IMAGES].bucket_name trong wrangler.jsonc
const DONE_FILE = ".wrangler/demo-remote-r2.json"; // khóa ảnh đã tải lên lần trước (khóa = md5 nội dung nên không cần tải lại)

function wrangler(args: string[]) {
  const r = spawnSync(process.execPath, [resolve("node_modules/wrangler/bin/wrangler.js"), ...args], { stdio: "inherit" });
  if (r.status !== 0) throw new Error(`wrangler ${args.slice(0, 3).join(" ")} lỗi (mã ${r.status ?? r.signal})`);
}

function main() {
  const now = Date.now();
  const ownerId = (key: string) => stableUuid(`user:${key}`);
  const built = buildHoaLac({ now, ownerId, orIgnore: true });
  const merchants = MERCHANTS.map((m) =>
    insert(
      "user",
      {
        id: ownerId(m.key), name: m.name, email: `${m.key}@demo.eat2save.invalid`, email_verified: true, image: null,
        created_at: now, updated_at: now, role: "merchant", phone: null, referral_code: stableRefCode(m.key), referred_by: null,
      },
      true,
    ),
  );

  const done = new Set<string>(existsSync(DONE_FILE) ? (JSON.parse(readFileSync(DONE_FILE, "utf8")) as string[]) : []);
  const todo = built.images.filter((i) => !done.has(i.key));

  process.stdout.write(
    [
      `Trang thật – ngày ${vnDate(now)}: ${MERCHANTS.length} chủ quán demo, ${HOA_LAC.length} quán, ${built.deals} deal, ${todo.length}/${built.images.length} ảnh cần tải lên.`,
      ...built.skipped.map((s) => `  ⚠️  bỏ qua: ${s}`),
      "",
    ].join("\n"),
  );
  if (!process.argv.includes("--yes")) {
    process.stdout.write("Chưa làm gì. Thêm --yes để nạp thật: npm run demo:remote -- --yes\n");
    process.exitCode = 1;
    return;
  }

  mkdirSync(".wrangler", { recursive: true });
  // Ảnh trước, dữ liệu sau: trang không bao giờ trỏ tới ảnh chưa có.
  if (todo.length) {
    writeFileSync(".wrangler/demo-remote-r2-todo.json", JSON.stringify(todo.map((i) => ({ key: i.key, file: resolve(i.file) }))));
    wrangler(["r2", "bulk", "put", BUCKET, "--remote", "--ct", "image/webp", "--filename", ".wrangler/demo-remote-r2-todo.json", "--force"]);
    for (const i of todo) done.add(i.key);
    writeFileSync(DONE_FILE, JSON.stringify([...done], null, 1));
  }
  writeFileSync(".wrangler/demo-remote.sql", [...merchants, ...built.sql].join("\n") + "\n");
  wrangler(["d1", "execute", "DB", "--remote", "--file", ".wrangler/demo-remote.sql", "--yes"]);
  process.stdout.write(
    `\nXong. Deal hôm nay hết hạn theo khung giờ; ngày mai chạy lại "npm run demo:remote -- --yes" để có deal mới.\n`,
  );
}

main();

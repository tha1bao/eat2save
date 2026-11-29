// Stop hook: chạy typecheck + test trước khi Claude được phép dừng.
// Lỗi => exit 2 và in log lỗi ra stderr để Claude tự sửa tiếp.
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {}

// Tránh vòng lặp vô hạn: nếu Claude đang chạy tiếp do chính hook này, cho dừng.
if (input.stop_hook_active) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const pkgPath = join(root, "package.json");
if (!existsSync(pkgPath)) process.exit(0); // chưa dựng project

const scripts = JSON.parse(readFileSync(pkgPath, "utf8")).scripts || {};
const steps = ["typecheck", "test"].filter((s) => scripts[s]);

for (const step of steps) {
  try {
    execSync(`npm run ${step} --silent`, {
      cwd: root,
      stdio: "pipe",
      env: { ...process.env, CI: "1" },
      timeout: 280_000,
    });
  } catch (err) {
    const out = `${err.stdout || ""}\n${err.stderr || ""}`.trim();
    const tail = out.split("\n").slice(-60).join("\n");
    process.stderr.write(
      `Stop hook: "npm run ${step}" đang lỗi. Sửa cho xanh rồi mới dừng.\n\n${tail}\n`
    );
    process.exit(2);
  }
}
process.exit(0);

import { hitRateLimit } from "@/src/lib/data/rateLimit";
import { clientIp, LIMITS, normalizedEmail } from "@/src/lib/rules/rateLimit";
import { createAuth } from "@/src/lib/server/auth";
import { getDb } from "@/src/lib/server/context";
import { json } from "@/src/lib/server/api";

// BR-04: đăng nhập / đăng ký / quên mật khẩu tối đa 5 lần/phút/IP.
const LIMITED = ["/sign-in", "/sign-up", "/forget-password", "/request-password-reset", "/reset-password", "/send-verification-email"];
// Các endpoint gửi email: thêm giới hạn theo địa chỉ nhận (chống spam hộp thư người khác).
const SENDS_EMAIL = ["/forget-password", "/request-password-reset", "/send-verification-email"];
// Endpoint Better Auth mà app không dùng (sửa hồ sơ/email, xóa tài khoản, liên kết MXH) ⇒ tắt để thu hẹp bề mặt tấn công.
const DISABLED = ["/update-user", "/change-email", "/delete-user", "/link-social", "/unlink-account"];

async function handle(req: Request): Promise<Response> {
  const path = new URL(req.url).pathname.replace(/^\/api\/auth/, "");
  if (DISABLED.some((p) => path === p || path.startsWith(`${p}/`))) return json({ message: "Not found" }, 404);
  if (req.method === "POST" && LIMITED.some((p) => path.startsWith(p))) {
    const db = getDb();
    const now = Date.now();
    if (!(await hitRateLimit(db, "auth", clientIp(req.headers), LIMITS.auth, now))) {
      return json({ message: "Bạn thử quá nhiều lần, vui lòng đợi 1 phút" }, 429);
    }
    if (SENDS_EMAIL.some((p) => path.startsWith(p))) {
      const email = normalizedEmail(await req.clone().json().catch(() => null));
      if (email && !(await hitRateLimit(db, "auth-email", email, LIMITS.authEmail, now))) {
        return json({ message: "Đã gửi quá nhiều email tới địa chỉ này, vui lòng thử lại sau 15 phút" }, 429);
      }
    }
  }
  return createAuth().handler(req);
}

export const GET = handle;
export const POST = handle;

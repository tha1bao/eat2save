import { hitRateLimit } from "@/src/lib/data/rateLimit";
import { clientIp, LIMITS } from "@/src/lib/rules/rateLimit";
import { createAuth } from "@/src/lib/server/auth";
import { getDb } from "@/src/lib/server/context";
import { json } from "@/src/lib/server/api";

// BR-04: đăng nhập / đăng ký / quên mật khẩu tối đa 5 lần/phút/IP.
const LIMITED = ["/sign-in", "/sign-up", "/forget-password", "/request-password-reset", "/reset-password", "/send-verification-email"];

async function handle(req: Request): Promise<Response> {
  const path = new URL(req.url).pathname.replace(/^\/api\/auth/, "");
  if (req.method === "POST" && LIMITED.some((p) => path.startsWith(p))) {
    const ok = await hitRateLimit(getDb(), "auth", clientIp(req.headers), LIMITS.auth, Date.now());
    if (!ok) return json({ message: "Bạn thử quá nhiều lần, vui lòng đợi 1 phút" }, 429);
  }
  return createAuth().handler(req);
}

export const GET = handle;
export const POST = handle;

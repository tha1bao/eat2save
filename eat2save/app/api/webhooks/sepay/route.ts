import { orderEmailInfo, processSepayWebhook } from "@/src/lib/data/orders";
import { orderPaid } from "@/src/lib/email/templates";
import { logSafe } from "@/src/lib/log";
import { sepayPayloadSchema, verifySepayAuth } from "@/src/lib/rules/webhook";
import { json } from "@/src/lib/server/api";
import { appUrl, getDb, getEnv, sendEmail } from "@/src/lib/server/context";
import { waitUntil } from "cloudflare:workers";

// BR-15: xác thực Apikey (so sánh an toàn thời gian), chống trùng, UPDATE có điều kiện, trả 200 nhanh.
export async function POST(req: Request): Promise<Response> {
  if (!verifySepayAuth(req.headers.get("authorization"), String(getEnv().SEPAY_WEBHOOK_API_KEY ?? ""))) {
    return json({ success: false, message: "Unauthorized" }, 401);
  }
  let body: unknown;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return json({ success: false, message: "Invalid JSON" }, 400);
  }
  const parsed = sepayPayloadSchema.safeParse(body);
  if (!parsed.success) return json({ success: false, message: "Invalid payload" }, 400);

  const db = getDb();
  try {
    const result = await processSepayWebhook(db, parsed.data, Date.now());
    logSafe("sepay: đã xử lý", { sepayId: parsed.data.id, status: result.status });
    if (result.status === "paid") {
      // Email gửi nền, không chặn phản hồi.
      waitUntil(
        (async () => {
          const info = await orderEmailInfo(db, result.orderId);
          if (!info) return;
          await sendEmail(
            db,
            orderPaid(info.email, {
              storeName: info.store.name,
              storeAddress: info.store.address,
              dealTitle: info.deal.title,
              qty: info.order.qty,
              amount: info.order.amountDue,
              pickupStart: info.deal.pickupStart,
              pickupEnd: info.deal.pickupEnd,
              pickupCode: info.order.pickupCode,
              url: appUrl(`/don-hang/${info.order.id}`),
            }),
          );
        })().catch((e) => logSafe("sepay: lỗi gửi email", e, "error")),
      );
    }
    return json({ success: true });
  } catch (e) {
    logSafe("sepay: lỗi xử lý", e, "error");
    return json({ success: false }, 500);
  }
}

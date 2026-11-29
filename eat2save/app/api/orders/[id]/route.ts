import { getMyOrder } from "@/src/lib/data/orders";
import { json, route, uuidParam } from "@/src/lib/server/api";

// Trang thanh toán gọi định kỳ để tự chuyển sang "đã thanh toán".
export const GET = route<{ id: string }>(async ({ db, actor, now }, p) => {
  const { order } = await getMyOrder(db, actor, uuidParam.parse(p.id), now);
  return json({ status: order.status, expiresAt: order.expiresAt, paid: order.status !== "pending_payment" && order.status !== "expired" });
});

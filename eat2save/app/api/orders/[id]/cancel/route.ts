import { customerCancelOrder, orderEmailInfo } from "@/src/lib/data/orders";
import { refundStatus } from "@/src/lib/email/templates";
import { cancelRefundAmount } from "@/src/lib/rules/cancel";
import { cancelOrderSchema } from "@/src/lib/schemas";
import { json, readJson, route, uuidParam } from "@/src/lib/server/api";
import { appUrl, sendEmail } from "@/src/lib/server/context";

export const POST = route<{ id: string }>(async ({ req, db, actor, now }, p) => {
  const id = uuidParam.parse(p.id);
  const bank = await readJson(req, cancelOrderSchema);
  const order = await customerCancelOrder(db, actor, id, bank, now);
  const info = await orderEmailInfo(db, order.id);
  if (info) await sendEmail(db, refundStatus(info.email, "requested", cancelRefundAmount(order), appUrl(`/don-hang/${order.id}`)));
  return json({ ok: true });
});

import { orderEmailInfo } from "@/src/lib/data/orders";
import { adminMarkRefunded } from "@/src/lib/data/support";
import { refundStatus } from "@/src/lib/email/templates";
import { markRefundedSchema } from "@/src/lib/rules/refund";
import { json, readJson, route, uuidParam } from "@/src/lib/server/api";
import { appUrl, sendEmail } from "@/src/lib/server/context";

// BR-23
export const POST = route<{ id: string }>(async ({ req, db, actor, now }, p) => {
  const { txRef } = await readJson(req, markRefundedSchema);
  const refund = await adminMarkRefunded(db, actor, uuidParam.parse(p.id), txRef, now);
  const info = await orderEmailInfo(db, refund.orderId);
  if (info) await sendEmail(db, refundStatus(info.email, "refunded", refund.amount, appUrl(`/don-hang/${refund.orderId}`)));
  return json({ ok: true });
});

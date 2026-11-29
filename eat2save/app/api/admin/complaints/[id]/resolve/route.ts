import { orderEmailInfo } from "@/src/lib/data/orders";
import { adminResolveComplaint } from "@/src/lib/data/support";
import { refundStatus } from "@/src/lib/email/templates";
import { resolveComplaintSchema } from "@/src/lib/schemas";
import { json, readJson, route, uuidParam } from "@/src/lib/server/api";
import { appUrl, sendEmail } from "@/src/lib/server/context";

export const POST = route<{ id: string }>(async ({ req, db, actor, now }, p) => {
  const input = await readJson(req, resolveComplaintSchema);
  const r = await adminResolveComplaint(db, actor, uuidParam.parse(p.id), input, now);
  const info = await orderEmailInfo(db, r.order.id);
  if (info)
    await sendEmail(db, refundStatus(info.email, r.accepted ? "complaint_accepted" : "complaint_rejected", r.amount, appUrl(`/don-hang/${r.order.id}`)));
  return json({ ok: true });
});

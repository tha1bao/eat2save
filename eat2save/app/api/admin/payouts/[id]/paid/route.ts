import { adminMarkPayoutPaid } from "@/src/lib/data/payouts";
import { markRefundedSchema } from "@/src/lib/rules/refund";
import { json, readJson, route, uuidParam } from "@/src/lib/server/api";

export const POST = route<{ id: string }>(async ({ req, db, actor, now }, p) => {
  const { txRef } = await readJson(req, markRefundedSchema);
  await adminMarkPayoutPaid(db, actor, uuidParam.parse(p.id), txRef, now);
  return json({ ok: true });
});

import { setRefundBank } from "@/src/lib/data/support";
import { refundBankSchema } from "@/src/lib/rules/refund";
import { json, readJson, route, uuidParam } from "@/src/lib/server/api";

export const POST = route<{ id: string }>(async ({ req, db, actor }, p) => {
  const bank = await readJson(req, refundBankSchema);
  await setRefundBank(db, actor, uuidParam.parse(p.id), bank);
  return json({ ok: true });
});

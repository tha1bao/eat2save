import { adminSetStoreStatus } from "@/src/lib/data/stores";
import { storeApproved } from "@/src/lib/email/templates";
import { storeStatusSchema } from "@/src/lib/schemas";
import { json, readJson, route, uuidParam } from "@/src/lib/server/api";
import { appUrl, sendEmail } from "@/src/lib/server/context";

export const POST = route<{ id: string }>(async ({ req, db, actor, now }, p) => {
  const { status } = await readJson(req, storeStatusSchema);
  const r = await adminSetStoreStatus(db, actor, uuidParam.parse(p.id), status, now);
  if (r.becameActive) await sendEmail(db, storeApproved(r.ownerEmail, r.store.name, appUrl("/quan")));
  return json({ ok: true });
});

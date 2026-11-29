import { updateMyStore } from "@/src/lib/data/stores";
import { storeInputSchema } from "@/src/lib/schemas";
import { json, readJson, route, uuidParam } from "@/src/lib/server/api";

export const PUT = route<{ id: string }>(async ({ req, db, actor }, p) => {
  const input = await readJson(req, storeInputSchema);
  await updateMyStore(db, actor, uuidParam.parse(p.id), input);
  return json({ ok: true });
});

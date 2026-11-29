import { closeDeal } from "@/src/lib/data/deals";
import { json, route, uuidParam } from "@/src/lib/server/api";

export const POST = route<{ id: string }>(async ({ db, actor, now }, p) => {
  await closeDeal(db, actor, uuidParam.parse(p.id), now);
  return json({ ok: true });
});

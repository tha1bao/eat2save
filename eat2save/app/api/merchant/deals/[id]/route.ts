import { reduceDealQty } from "@/src/lib/data/deals";
import { reduceQtySchema } from "@/src/lib/schemas";
import { json, readJson, route, uuidParam } from "@/src/lib/server/api";

// BR-10: giảm số lượng.
export const PATCH = route<{ id: string }>(async ({ req, db, actor }, p) => {
  const { qtyTotal } = await readJson(req, reduceQtySchema);
  await reduceDealQty(db, actor, uuidParam.parse(p.id), qtyTotal);
  return json({ ok: true });
});

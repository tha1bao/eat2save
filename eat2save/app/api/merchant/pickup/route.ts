import { requireActor } from "@/src/lib/data/common";
import { confirmPickup } from "@/src/lib/data/orders";
import { LIMITS } from "@/src/lib/rules/rateLimit";
import { pickupSchema } from "@/src/lib/schemas";
import { enforceLimit, json, readJson, route } from "@/src/lib/server/api";

// BR-17, BR-18: nhập/quét mã lấy hàng. Giới hạn 30 lần/phút/người để không dò được mã.
export const POST = route(async ({ req, db, actor, now, settings }) => {
  const a = requireActor(actor);
  await enforceLimit(db, "pickup", a.id, LIMITS.pickup, now);
  const { storeId, code } = await readJson(req, pickupSchema);
  const r = await confirmPickup(db, a, storeId, code, now, await settings());
  return json(r);
});

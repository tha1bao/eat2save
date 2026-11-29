import { confirmPickup } from "@/src/lib/data/orders";
import { pickupSchema } from "@/src/lib/schemas";
import { json, readJson, route } from "@/src/lib/server/api";

// BR-17, BR-18: nhập/quét mã lấy hàng.
export const POST = route(async ({ req, db, actor, now, settings }) => {
  const { storeId, code } = await readJson(req, pickupSchema);
  const r = await confirmPickup(db, actor, storeId, code, now, await settings());
  return json(r);
});

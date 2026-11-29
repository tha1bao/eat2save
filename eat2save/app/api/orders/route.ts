import { requireActor } from "@/src/lib/data/common";
import { createOrder } from "@/src/lib/data/orders";
import { LIMITS } from "@/src/lib/rules/rateLimit";
import { createOrderSchema } from "@/src/lib/schemas";
import { enforceLimit, json, readJson, route } from "@/src/lib/server/api";

// L-05: tạo đơn tối đa 10 lần/phút/người.
export const POST = route(async ({ req, db, actor, now, settings }) => {
  const a = requireActor(actor);
  await enforceLimit(db, "order", a.id, LIMITS.createOrder, now);
  const input = await readJson(req, createOrderSchema);
  const order = await createOrder(db, a, input, now, await settings());
  return json({ id: order.id }, 201);
});

import { adminCreatePayout } from "@/src/lib/data/payouts";
import { payoutCreateSchema } from "@/src/lib/schemas";
import { json, readJson, route } from "@/src/lib/server/api";

export const POST = route(async ({ req, db, actor, now, settings }) => {
  const { storeId, at } = await readJson(req, payoutCreateSchema);
  const r = await adminCreatePayout(db, actor, storeId, at, now, await settings());
  return json(r, 201);
});

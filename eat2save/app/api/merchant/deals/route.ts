import { createDeal } from "@/src/lib/data/deals";
import { dealInputSchema } from "@/src/lib/schemas";
import { json, readJson, route } from "@/src/lib/server/api";

export const POST = route(async ({ req, db, actor, now }) => {
  const input = await readJson(req, dealInputSchema);
  const deal = await createDeal(db, actor, input, now);
  return json({ id: deal.id }, 201);
});

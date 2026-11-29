import { createReview } from "@/src/lib/data/support";
import { reviewInputSchema } from "@/src/lib/rules/review";
import { json, readJson, route, uuidParam } from "@/src/lib/server/api";

export const POST = route<{ id: string }>(async ({ req, db, actor, now }, p) => {
  const input = await readJson(req, reviewInputSchema);
  await createReview(db, actor, uuidParam.parse(p.id), input, now);
  return json({ ok: true }, 201);
});

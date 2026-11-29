import { listOpenDeals } from "@/src/lib/data/deals";
import { dealFilterSchema } from "@/src/lib/schemas";
import { json, route } from "@/src/lib/server/api";

export const GET = route(async ({ req, db, now }) => {
  const url = new URL(req.url);
  const filter = dealFilterSchema.parse(Object.fromEntries([...url.searchParams].filter(([, v]) => v !== "")));
  const deals = await listOpenDeals(db, filter, now);
  return json({ deals });
});

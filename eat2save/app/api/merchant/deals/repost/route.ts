import { z } from "zod";
import { repostYesterday } from "@/src/lib/data/deals";
import { json, readJson, route } from "@/src/lib/server/api";

export const POST = route(async ({ req, db, actor, now }) => {
  const { storeId } = await readJson(req, z.object({ storeId: z.string().uuid() }));
  const r = await repostYesterday(db, actor, storeId, now);
  return json({ created: r.created.length, found: r.found, skipped: r.skipped });
});

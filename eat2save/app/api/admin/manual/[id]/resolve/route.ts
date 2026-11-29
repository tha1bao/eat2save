import { adminResolveManual } from "@/src/lib/data/support";
import { resolveManualSchema } from "@/src/lib/schemas";
import { json, readJson, route, uuidParam } from "@/src/lib/server/api";

export const POST = route<{ id: string }>(async ({ req, db, actor, now }, p) => {
  const { note } = await readJson(req, resolveManualSchema);
  await adminResolveManual(db, actor, uuidParam.parse(p.id), note, now);
  return json({ ok: true });
});

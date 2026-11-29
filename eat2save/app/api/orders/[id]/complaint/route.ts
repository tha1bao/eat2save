import { createComplaint } from "@/src/lib/data/support";
import { complaintInputSchema } from "@/src/lib/schemas";
import { json, readJson, route, uuidParam } from "@/src/lib/server/api";

export const POST = route<{ id: string }>(async ({ req, db, actor, now }, p) => {
  const input = await readJson(req, complaintInputSchema);
  const r = await createComplaint(db, actor, uuidParam.parse(p.id), input, now);
  return json(r, 201);
});

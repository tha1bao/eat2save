import { updateSettings } from "@/src/lib/data/settings";
import { json, readJson, route } from "@/src/lib/server/api";
import { settingsSchema } from "@/src/lib/rules/settings";

export const PUT = route(async ({ req, db, actor, now }) => {
  const patch = await readJson(req, settingsSchema.partial());
  const s = await updateSettings(db, actor, patch, now);
  return json({ settings: s });
});

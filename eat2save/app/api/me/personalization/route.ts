import { setPersonalization } from "@/src/lib/data/discovery";
import { personalizationSchema } from "@/src/lib/schemas";
import { json, readJson, route } from "@/src/lib/server/api";

/** BR-38: khách bật/tắt "Gợi ý theo sở thích". */
export const PUT = route(async ({ req, db, actor, now }) => {
  const { enabled } = await readJson(req, personalizationSchema);
  await setPersonalization(db, actor, enabled, now);
  return json({ enabled });
});

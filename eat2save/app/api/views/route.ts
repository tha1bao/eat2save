import { recordView } from "@/src/lib/data/discovery";
import { LIMITS } from "@/src/lib/rules/rateLimit";
import { viewInputSchema } from "@/src/lib/schemas";
import { enforceLimit, json, readJson, route } from "@/src/lib/server/api";

/**
 * BR-38: trình duyệt báo một lượt xem deal/quán. Chỉ ghi cho khách đang bật "Gợi ý theo sở thích";
 * người khác nhận { recorded: false }. Tối đa 120 lượt/giờ/tài khoản (L-05).
 */
export const POST = route(async ({ req, db, actor, now }) => {
  const input = await readJson(req, viewInputSchema);
  if (!actor || actor.role !== "customer") return json({ recorded: false });
  await enforceLimit(db, "views", actor.id, LIMITS.views, now);
  return json({ recorded: await recordView(db, actor, input, now) });
});

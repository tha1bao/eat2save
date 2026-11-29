import { applyReferralCode } from "@/src/lib/data/points";
import { referralApplySchema } from "@/src/lib/schemas";
import { json, readJson, route } from "@/src/lib/server/api";

export const POST = route(async ({ req, db, actor, now }) => {
  const { code } = await readJson(req, referralApplySchema);
  await applyReferralCode(db, actor, code, now);
  return json({ ok: true });
});

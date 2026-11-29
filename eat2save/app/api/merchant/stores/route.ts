import { registerStore } from "@/src/lib/data/stores";
import { storeInputSchema } from "@/src/lib/schemas";
import { json, readJson, route } from "@/src/lib/server/api";

// Đăng ký cửa hàng (BR-01, BR-05).
export const POST = route(async ({ req, db, actor, now }) => {
  const input = await readJson(req, storeInputSchema);
  const store = await registerStore(db, actor, input, now);
  return json({ id: store.id }, 201);
});

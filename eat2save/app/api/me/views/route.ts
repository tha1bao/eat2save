import { clearMyViews } from "@/src/lib/data/discovery";
import { json, route } from "@/src/lib/server/api";

/** BR-38: "Xóa lịch sử xem" – chỉ xóa lịch sử của chính người đang đăng nhập. */
export const DELETE = route(async ({ db, actor }) => {
  return json({ deleted: await clearMyViews(db, actor) });
});

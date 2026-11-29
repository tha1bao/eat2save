// Chọn quán đang làm việc cho chủ quán có nhiều quán (BR-02). Quyền vẫn kiểm trong lớp data.
import { redirect } from "next/navigation";
import { listMyStores } from "../data/stores";
import { getDb } from "./context";
import { requirePageActor } from "./page";

export async function merchantContext(path: string, storeParam?: string) {
  const actor = await requirePageActor(path);
  if (actor.role !== "merchant") redirect(actor.role === "admin" ? "/admin" : "/quan/dang-ky");
  const db = getDb();
  const stores = await listMyStores(db, actor);
  if (stores.length === 0) redirect("/quan/dang-ky");
  const store = stores.find((s) => s.id === storeParam) ?? stores[0]!;
  return { actor, db, stores, store };
}

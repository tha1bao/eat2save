import { and, count, desc, eq } from "drizzle-orm";
import { schema, type Db } from "../../db/client";
import type { StoreInput } from "../schemas";
import { AppError, notFound, requireActor, requireRole, newId, type Actor } from "./common";

export type Store = typeof schema.stores.$inferSelect;

/**
 * Luồng "Đăng ký cửa hàng" (BR-01, BR-05): tài khoản khách chưa từng đặt đơn được chuyển thành merchant;
 * merchant thêm được nhiều quán (BR-02). Mỗi quán mới ở trạng thái pending.
 */
export async function registerStore(db: Db, actor: Actor | null, input: StoreInput, now: number): Promise<Store> {
  const a = requireActor(actor);
  if (a.role === "admin") throw new AppError(403, "Tài khoản admin không đăng ký quán");
  if (a.role === "customer") {
    const [{ n }] = await db.select({ n: count() }).from(schema.orders).where(eq(schema.orders.userId, a.id)).all();
    if ((n ?? 0) > 0)
      throw new AppError(
        409,
        "Tài khoản này đã đặt đơn với vai trò khách. Mỗi tài khoản chỉ có một vai trò, vui lòng dùng email khác để đăng ký cửa hàng.",
      );
    await db.update(schema.user).set({ role: "merchant" }).where(eq(schema.user.id, a.id)).run();
  }
  const store = {
    id: newId(),
    ownerId: a.id,
    ...input,
    imageKey: input.imageKey ?? null,
    status: "pending" as const,
    cancelCount: 0,
    createdAt: now,
    approvedAt: null,
  };
  await db.insert(schema.stores).values(store).run();
  return store;
}

export async function listMyStores(db: Db, actor: Actor | null): Promise<Store[]> {
  const a = requireRole(actor, "merchant");
  return db.select().from(schema.stores).where(eq(schema.stores.ownerId, a.id)).orderBy(schema.stores.createdAt).all();
}

/** BR-02 / L-03: chỉ trả quán thuộc người đang đăng nhập; quán người khác ⇒ 404. */
export async function getMyStore(db: Db, actor: Actor | null, storeId: string): Promise<Store> {
  const a = requireRole(actor, "merchant");
  const store = await db
    .select()
    .from(schema.stores)
    .where(and(eq(schema.stores.id, storeId), eq(schema.stores.ownerId, a.id)))
    .get();
  if (!store) throw notFound("Không tìm thấy quán");
  return store;
}

export async function updateMyStore(db: Db, actor: Actor | null, storeId: string, input: StoreInput): Promise<void> {
  const store = await getMyStore(db, actor, storeId);
  await db
    .update(schema.stores)
    .set({ ...input, imageKey: input.imageKey ?? store.imageKey })
    .where(and(eq(schema.stores.id, store.id), eq(schema.stores.ownerId, store.ownerId)))
    .run();
}

/** Thông tin công khai của quán đang hoạt động. */
export async function getPublicStore(db: Db, storeId: string) {
  const store = await db
    .select({
      id: schema.stores.id,
      name: schema.stores.name,
      type: schema.stores.type,
      address: schema.stores.address,
      lat: schema.stores.lat,
      lng: schema.stores.lng,
      phone: schema.stores.phone,
      imageKey: schema.stores.imageKey,
      description: schema.stores.description,
    })
    .from(schema.stores)
    .where(and(eq(schema.stores.id, storeId), eq(schema.stores.status, "active")))
    .get();
  if (!store) throw notFound("Không tìm thấy quán");
  return store;
}

// ───── Admin ─────
export async function adminListStores(db: Db, actor: Actor | null, status?: Store["status"]) {
  requireRole(actor, "admin");
  const q = db
    .select({
      store: schema.stores,
      ownerEmail: schema.user.email,
      ownerName: schema.user.name,
    })
    .from(schema.stores)
    .innerJoin(schema.user, eq(schema.user.id, schema.stores.ownerId));
  return (status ? q.where(eq(schema.stores.status, status)) : q).orderBy(desc(schema.stores.createdAt)).all();
}

/** BR-05: duyệt / khóa quán. Khóa ⇒ deal đang mở bị ẩn (lọc theo trạng thái quán khi hiển thị). */
export async function adminSetStoreStatus(
  db: Db,
  actor: Actor | null,
  storeId: string,
  status: "active" | "suspended",
  now: number,
): Promise<{ store: Store; ownerEmail: string; becameActive: boolean }> {
  requireRole(actor, "admin");
  const row = await db
    .select({ store: schema.stores, ownerEmail: schema.user.email })
    .from(schema.stores)
    .innerJoin(schema.user, eq(schema.user.id, schema.stores.ownerId))
    .where(eq(schema.stores.id, storeId))
    .get();
  if (!row) throw notFound("Không tìm thấy quán");
  const becameActive = status === "active" && row.store.status !== "active";
  await db
    .update(schema.stores)
    .set({ status, approvedAt: becameActive ? (row.store.approvedAt ?? now) : row.store.approvedAt })
    .where(eq(schema.stores.id, storeId))
    .run();
  return { store: { ...row.store, status }, ownerEmail: row.ownerEmail, becameActive };
}

import { createDb, schema, type Db } from "../../src/db/client";
import type { Actor } from "../../src/lib/data/common";
import { HOUR, MINUTE, vnDayStart } from "../../src/lib/rules/time";
import { createTestD1 } from "./d1";

// 29/11/2026 12:00 giờ VN
export const NOON = Date.UTC(2026, 10, 29, 5, 0, 0);
export const at = (h: number, m = 0) => vnDayStart(NOON) + h * HOUR + m * MINUTE;

export function setupDb(): Db {
  return createDb(createTestD1());
}

let seq = 0;
export async function makeUser(db: Db, role: Actor["role"] = "customer", verified = true): Promise<Actor> {
  seq++;
  const actor: Actor = { id: `u${seq}`, email: `user${seq}@test.vn`, name: `User ${seq}`, role, emailVerified: verified };
  await db
    .insert(schema.user)
    .values({
      id: actor.id,
      name: actor.name,
      email: actor.email,
      emailVerified: verified,
      role,
      referralCode: `REF${String(seq).padStart(5, "0")}`,
      createdAt: new Date(NOON),
      updatedAt: new Date(NOON),
    })
    .run();
  return actor;
}

export async function makeStore(db: Db, owner: Actor, opts: Partial<typeof schema.stores.$inferInsert> = {}) {
  seq++;
  const store = {
    id: crypto.randomUUID(),
    ownerId: owner.id,
    name: `Quán ${seq}`,
    type: "bakery" as const,
    address: "Hòa Lạc",
    lat: 21.0,
    lng: 105.5,
    phone: "0912345678",
    description: "",
    bankName: "MB",
    bankAccount: "0123456789",
    bankHolder: "CHU QUAN",
    taxType: "household" as const,
    status: "active" as const,
    createdAt: NOON,
    ...opts,
  };
  await db.insert(schema.stores).values(store).run();
  return store;
}

export async function makeDeal(db: Db, storeId: string, opts: Partial<typeof schema.deals.$inferInsert> = {}) {
  const deal = {
    id: crypto.randomUUID(),
    storeId,
    kind: "combo" as const,
    size: "S" as const,
    title: "Combo S tiệm bánh",
    price: 25000,
    originalPrice: 35000,
    qtyTotal: 5,
    qtyRemaining: 5,
    pickupStart: at(17),
    pickupEnd: at(19),
    allergyNote: "",
    status: "open" as const,
    createdAt: NOON,
    ...opts,
  };
  await db.insert(schema.deals).values(deal).run();
  return deal;
}

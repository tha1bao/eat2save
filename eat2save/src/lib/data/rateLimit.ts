import { lt, sql } from "drizzle-orm";
import { schema, type Db } from "../../db/client";
import { isOverLimit, windowExpiry, windowKey, type LimitRule } from "../rules/rateLimit";

/** Tăng bộ đếm nguyên tử; trả true nếu còn trong hạn mức (BR-04, L-05). */
export async function hitRateLimit(db: Db, bucket: string, id: string, rule: LimitRule, now: number): Promise<boolean> {
  const key = windowKey(bucket, id, now, rule);
  const row = await db
    .insert(schema.rateLimits)
    .values({ key, count: 1, expiresAt: windowExpiry(now, rule) })
    .onConflictDoUpdate({ target: schema.rateLimits.key, set: { count: sql`${schema.rateLimits.count} + 1` } })
    .returning({ count: schema.rateLimits.count })
    .get();
  return !isOverLimit(row?.count ?? 1, rule);
}

export async function purgeRateLimits(db: Db, now: number) {
  await db.delete(schema.rateLimits).where(lt(schema.rateLimits.expiresAt, now)).run();
}

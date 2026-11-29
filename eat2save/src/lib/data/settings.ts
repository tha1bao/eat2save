import { schema, type Db } from "../../db/client";
import { mergeSettings, settingsSchema, type Settings } from "../rules/settings";
import { requireRole, type Actor } from "./common";

export async function getSettings(db: Db): Promise<Settings> {
  const rows = await db.select().from(schema.settings).all();
  const stored: Record<string, unknown> = {};
  for (const r of rows) {
    try {
      stored[r.key] = JSON.parse(r.value);
    } catch {
      /* bỏ giá trị hỏng */
    }
  }
  return mergeSettings(stored);
}

/** Chỉ admin; validate bằng Zod. */
export async function updateSettings(db: Db, actor: Actor | null, patch: unknown, now: number): Promise<Settings> {
  requireRole(actor, "admin");
  const parsed = settingsSchema.partial().parse(patch);
  const entries = Object.entries(parsed).filter(([, v]) => v !== undefined);
  if (entries.length > 0) {
    const stmts = entries.map(([key, value]) =>
      db
        .insert(schema.settings)
        .values({ key, value: JSON.stringify(value), updatedAt: now })
        .onConflictDoUpdate({ target: schema.settings.key, set: { value: JSON.stringify(value), updatedAt: now } }),
    );
    await db.batch(stmts as [ (typeof stmts)[number], ...(typeof stmts)[number][] ]);
  }
  return getSettings(db);
}

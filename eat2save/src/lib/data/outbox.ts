import { and, asc, desc, eq, lt } from "drizzle-orm";
import { schema, type Db } from "../../db/client";
import { logSafe } from "../log";
import { newId } from "./common";

export type EmailMessage = { to: string; subject: string; html: string; text: string };

export async function enqueueEmail(db: Db, msg: EmailMessage, now: number): Promise<string> {
  const id = newId();
  await db.insert(schema.emailOutbox).values({ id, ...msg, status: "pending", attempts: 0, createdAt: now }).run();
  return id;
}

export type Mailer = { from: string | null; send: (msg: EmailMessage & { from: string }) => Promise<unknown> };

/**
 * Gửi một email trong outbox. Lỗi không ném ra ngoài (BR-31): ghi lỗi để cron gửi lại.
 * Chưa cấu hình domain (local) ⇒ giữ ở outbox, xem tại /dev/mailbox.
 */
export async function deliverEmail(db: Db, mailer: Mailer, id: string, now: number): Promise<boolean> {
  const msg = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.id, id)).get();
  if (!msg || msg.status === "sent") return true;
  if (!mailer.from) {
    logSafe("email: chưa cấu hình EMAIL_FROM_DOMAIN, giữ trong outbox", { id, to: msg.to, subject: msg.subject });
    return false;
  }
  try {
    await mailer.send({ from: mailer.from, to: msg.to, subject: msg.subject, html: msg.html, text: msg.text });
    await db.update(schema.emailOutbox).set({ status: "sent", sentAt: now, attempts: msg.attempts + 1 }).where(eq(schema.emailOutbox.id, id)).run();
    return true;
  } catch (e) {
    const err = e as { code?: string; message?: string };
    const attempts = msg.attempts + 1;
    await db
      .update(schema.emailOutbox)
      .set({ status: attempts >= 5 ? "failed" : "pending", attempts, lastError: `${err.code ?? ""} ${err.message ?? ""}`.slice(0, 300) })
      .where(eq(schema.emailOutbox.id, id))
      .run();
    logSafe("email: gửi thất bại", { id, code: err.code, message: err.message }, "error");
    return false;
  }
}

/** Cron: gửi lại các email còn pending (BR-31). */
export async function retryPendingEmails(db: Db, mailer: Mailer, now: number, limit = 25) {
  if (!mailer.from) return 0;
  const pending = await db
    .select({ id: schema.emailOutbox.id })
    .from(schema.emailOutbox)
    .where(and(eq(schema.emailOutbox.status, "pending"), lt(schema.emailOutbox.createdAt, now)))
    .orderBy(asc(schema.emailOutbox.createdAt))
    .limit(limit)
    .all();
  let sent = 0;
  for (const p of pending) if (await deliverEmail(db, mailer, p.id, now)) sent++;
  return sent;
}

/** Hộp thư local (chỉ dùng khi chạy dev, chưa có domain). */
export async function devMailbox(db: Db) {
  return db.select().from(schema.emailOutbox).orderBy(desc(schema.emailOutbox.createdAt)).limit(30).all();
}

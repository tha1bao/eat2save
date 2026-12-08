import { and, asc, desc, eq, lt, lte, or, type SQL } from "drizzle-orm";
import { schema, type Db } from "../../db/client";
import { logSafe } from "../log";
import { isEmailStale, STALE_EMAIL_ERROR, staleCreatedAtCutoff } from "../rules/email";
import { changes, newId } from "./common";

/** `expiresAt` (BR-42): hạn riêng của thư, tới mốc này thì không gửi nữa; bỏ trống ⇒ chỉ áp ngưỡng 24 giờ. */
export type EmailMessage = { to: string; subject: string; html: string; text: string; expiresAt?: number | null };

export async function enqueueEmail(db: Db, msg: EmailMessage, now: number): Promise<string> {
  const id = newId();
  await db.insert(schema.emailOutbox).values({ id, ...msg, status: "pending", attempts: 0, createdAt: now }).run();
  return id;
}

export type Mailer = { from: string | null; send: (msg: EmailMessage & { from: string }) => Promise<unknown> };

/** BR-42: chuyển thư còn `pending` khớp điều kiện sang `failed` (không gửi) bằng một câu UPDATE có điều kiện. */
async function dropPending(db: Db, where: SQL | undefined): Promise<number> {
  const res = await db
    .update(schema.emailOutbox)
    .set({ status: "failed", lastError: STALE_EMAIL_ERROR })
    .where(and(eq(schema.emailOutbox.status, "pending"), where))
    .run();
  return changes(res);
}

/** BR-42: bỏ mọi thư `pending` đã quá hạn (cùng điều kiện với `isEmailStale`), trả số thư bị bỏ. */
export async function expireStaleEmails(db: Db, now: number): Promise<number> {
  const t = schema.emailOutbox;
  const n = await dropPending(db, or(lte(t.createdAt, staleCreatedAtCutoff(now)), lte(t.expiresAt, now)));
  if (n > 0) logSafe("email: bỏ thư quá hạn, không gửi (BR-42)", { count: n });
  return n;
}

/**
 * Gửi một email trong outbox. Lỗi không ném ra ngoài (BR-31): ghi lỗi để cron gửi lại.
 * Thư đã quá hạn (BR-42) ⇒ `failed`, không gửi.
 * Chưa cấu hình domain (local) ⇒ giữ ở outbox, xem tại /dev/mailbox.
 */
export async function deliverEmail(db: Db, mailer: Mailer, id: string, now: number): Promise<boolean> {
  const msg = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.id, id)).get();
  if (!msg || msg.status === "sent") return true;
  if (isEmailStale(msg, now)) {
    if ((await dropPending(db, eq(schema.emailOutbox.id, id))) > 0) logSafe("email: quá hạn, không gửi (BR-42)", { id });
    return false;
  }
  if (!mailer.from) {
    // L-13: không ghi tiêu đề – tiêu đề thư "Đã thanh toán" chứa mã lấy hàng (xem nội dung ở /dev/mailbox).
    logSafe("email: chưa cấu hình EMAIL_FROM_DOMAIN, giữ trong outbox", { id, to: msg.to });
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

/**
 * Cron: bỏ thư quá hạn (BR-42) rồi gửi lại các email còn pending (BR-31), cũ nhất trước.
 * Bỏ thư quá hạn cả khi chưa có domain ⇒ ngày cấu hình EMAIL_FROM_DOMAIN không còn thư cũ để gửi dồn.
 */
export async function retryPendingEmails(db: Db, mailer: Mailer, now: number, limit = 25) {
  await expireStaleEmails(db, now);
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

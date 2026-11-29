// Chỉ dùng ở server (route handler, server component, worker). Binding lấy từ env của Workers.
import { env, waitUntil } from "cloudflare:workers";
import { createDb, type Db } from "../../db/client";
import { deliverEmail, enqueueEmail, type EmailMessage, type Mailer } from "../data/outbox";
import { logSafe } from "../log";

export function getEnv(): Env {
  return env as Env;
}

export function getDb(): Db {
  return createDb(getEnv().DB);
}

export function appUrl(path = "/"): string {
  const base = String(getEnv().APP_URL || "http://localhost:5173").replace(/\/$/, "");
  return `${base}${path}`;
}

export function emailFromDomain(): string {
  return String(getEnv().EMAIL_FROM_DOMAIN ?? "").trim();
}

export function getMailer(): Mailer {
  const domain = emailFromDomain();
  return {
    from: domain ? `no-reply@${domain}` : null,
    send: (m) => getEnv().EMAIL.send({ from: { email: m.from, name: "EatTwoSave" }, to: m.to, subject: m.subject, html: m.html, text: m.text }),
  };
}

/** Ghi vào outbox rồi gửi nền bằng waitUntil (không chặn phản hồi – BR-15, BR-31). */
export async function sendEmail(db: Db, msg: EmailMessage): Promise<void> {
  const now = Date.now();
  const id = await enqueueEmail(db, msg, now);
  const task = deliverEmail(db, getMailer(), id, now).catch((e) => logSafe("email: lỗi nền", e, "error"));
  try {
    waitUntil(task);
  } catch {
    await task;
  }
}

/** Hộp thư local chỉ bật khi chạy localhost và chưa có domain gửi thư. */
export function devMailboxEnabled(): boolean {
  return !emailFromDomain() && String(getEnv().APP_URL).startsWith("http://localhost");
}

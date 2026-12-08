// Chỉ dùng ở server (route handler, server component, worker). Binding lấy từ env của Workers.
import { env, waitUntil } from "cloudflare:workers";
import { createDb, type Db } from "../../db/client";
import { deliverEmail, enqueueEmail, type EmailMessage, type Mailer } from "../data/outbox";
import { logSafe } from "../log";
import { emailPasswordEnabled } from "../rules/signin";
import { isLocalHost } from "./headers";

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

/** BR-41: mở đăng ký/đăng nhập/quên mật khẩu bằng email chưa (chỉ khi gửi được thư, hoặc chạy local). */
export function emailLoginEnabled(): boolean {
  return emailPasswordEnabled({ emailFromDomain: emailFromDomain(), appUrl: String(getEnv().APP_URL ?? "") });
}

/** Đã cấu hình đăng nhập Google (GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET) chưa. */
export function googleLoginEnabled(): boolean {
  const e = getEnv();
  return Boolean(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET);
}

export function getMailer(): Mailer {
  const domain = emailFromDomain();
  return {
    from: domain ? `no-reply@${domain}` : null,
    send: (m) => getEnv().EMAIL.send({ from: { email: m.from, name: "Eat2Save" }, to: m.to, subject: m.subject, html: m.html, text: m.text }),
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

/**
 * Hộp thư local chỉ bật khi chạy localhost và chưa có domain gửi thư. Kiểm cả host của request:
 * lỡ deploy với APP_URL mặc định (localhost) thì trang này vẫn không mở được từ Internet
 * (nó hiện cả link đặt lại mật khẩu của mọi người).
 */
export function devMailboxEnabled(requestHost: string | null): boolean {
  return !emailFromDomain() && String(getEnv().APP_URL).startsWith("http://localhost") && isLocalHost(requestHost);
}

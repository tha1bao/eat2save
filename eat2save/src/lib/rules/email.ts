// BR-42: thư nằm chờ trong outbox quá hạn thì bỏ, không gửi nữa
// (ví dụ ngày mới cấu hình EMAIL_FROM_DOMAIN: không gửi dồn thư cũ, lỗi thời cho khách).
import { PICKUP_GRACE } from "./pickup";
import { HOUR } from "./time";

/** BR-42: thư chờ gửi quá 24 giờ (tính từ lúc tạo) thì không gửi nữa. */
export const EMAIL_MAX_AGE = 24 * HOUR;

/** Lý do ghi vào `lastError` khi bỏ một thư quá hạn. */
export const STALE_EMAIL_ERROR = "Quá hạn, không gửi (BR-42)";

/**
 * BR-42: hạn riêng của thư gắn với giờ lấy hàng (sớm hơn ngưỡng 24 giờ).
 * - `reminder` (nhắc 30 phút trước giờ lấy): hết hạn khi tới giờ bắt đầu lấy.
 * - `paid` (đã thanh toán, kèm mã lấy hàng): hết hạn khi qua giờ kết thúc lấy + 30 phút ân hạn
 *   (lúc đó đơn đã `completed` hoặc `no_show` – BR-18, BR-19).
 */
export function pickupEmailExpiry(kind: "reminder" | "paid", w: { pickupStart: number; pickupEnd: number }): number {
  return kind === "reminder" ? w.pickupStart : w.pickupEnd + PICKUP_GRACE;
}

/** BR-42: hạn gửi = mốc sớm hơn giữa (lúc tạo + 24 giờ) và hạn riêng của thư (nếu có). */
export function emailDeadline(createdAt: number, expiresAt?: number | null): number {
  const byAge = createdAt + EMAIL_MAX_AGE;
  return expiresAt == null ? byAge : Math.min(byAge, expiresAt);
}

/** BR-42: tới hạn gửi (đúng mốc cũng tính) thì không gửi nữa. */
export function isEmailStale(email: { createdAt: number; expiresAt?: number | null }, now: number): boolean {
  return now >= emailDeadline(email.createdAt, email.expiresAt);
}

/** BR-42: thư tạo lúc ≤ mốc này đã quá 24 giờ (cho câu UPDATE hàng loạt; khớp `isEmailStale`). */
export function staleCreatedAtCutoff(now: number): number {
  return now - EMAIL_MAX_AGE;
}

import { HOUR, MINUTE } from "./time";

export type LimitRule = { max: number; windowMs: number };

/** BR-04 / L-05 */
export const LIMITS = {
  auth: { max: 5, windowMs: MINUTE },
  createOrder: { max: 10, windowMs: MINUTE },
  upload: { max: 20, windowMs: HOUR },
  /** Quán nhập mã lấy hàng: chặn dò mã hàng loạt. */
  pickup: { max: 30, windowMs: MINUTE },
  /** Email quên mật khẩu / xác minh gửi tới cùng một địa chỉ: chống spam hộp thư người khác. */
  authEmail: { max: 3, windowMs: 15 * MINUTE },
  /** BR-38: ghi lượt xem deal/quán (lịch sử cho gợi ý). */
  views: { max: 120, windowMs: HOUR },
} satisfies Record<string, LimitRule>;

/** Email trong body (đã chuẩn hóa) để giới hạn theo địa chỉ nhận; null nếu không có/không hợp lệ. */
export function normalizedEmail(body: unknown): string | null {
  const email = (body as { email?: unknown } | null)?.email;
  if (typeof email !== "string") return null;
  const e = email.trim().toLowerCase();
  return e.length > 0 && e.length <= 254 && e.includes("@") ? e : null;
}

/** Khóa cửa sổ cố định: bucket:id:chỉ-số-cửa-sổ. */
export function windowKey(bucket: string, id: string, now: number, rule: LimitRule): string {
  return `${bucket}:${id}:${Math.floor(now / rule.windowMs)}`;
}

export function windowExpiry(now: number, rule: LimitRule): number {
  return (Math.floor(now / rule.windowMs) + 1) * rule.windowMs;
}

/** Sau khi tăng đếm: vượt ngưỡng ⇒ chặn (429). */
export function isOverLimit(countAfterIncrement: number, rule: LimitRule): boolean {
  return countAfterIncrement > rule.max;
}

/** IP người dùng: chỉ tin `cf-connecting-ip`, không tin `x-forwarded-for`. */
export function clientIp(headers: Headers): string {
  return headers.get("cf-connecting-ip")?.trim() || "unknown";
}

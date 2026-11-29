import { HOUR, MINUTE } from "./time";

export type LimitRule = { max: number; windowMs: number };

/** BR-04 / L-05 */
export const LIMITS = {
  auth: { max: 5, windowMs: MINUTE },
  createOrder: { max: 10, windowMs: MINUTE },
  upload: { max: 20, windowMs: HOUR },
} satisfies Record<string, LimitRule>;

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

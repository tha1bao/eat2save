import { MINUTE } from "./time";

/** BR-17: bỏ ký tự dễ nhầm O/0/I/1. */
export const PICKUP_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const PICKUP_CODE_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

/** BR-17: mã lấy hàng 6 ký tự, ngẫu nhiên đều (rejection sampling). */
export function generatePickupCode(): string {
  const out: string[] = [];
  const buf = new Uint8Array(16);
  while (out.length < 6) {
    crypto.getRandomValues(buf);
    for (const b of buf) {
      // 256 = 8 × 32 nên b % 32 không lệch.
      out.push(PICKUP_ALPHABET[b % 32]!);
      if (out.length === 6) break;
    }
  }
  return out.join("");
}

export function normalizePickupCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, "");
}

export const EARLY_PICKUP = 15 * MINUTE;
export const PICKUP_GRACE = 30 * MINUTE;

/** BR-18: xác nhận được từ 15 phút trước giờ bắt đầu đến 30 phút sau giờ kết thúc. */
export function canConfirmPickup(now: number, pickupStart: number, pickupEnd: number): boolean {
  return now >= pickupStart - EARLY_PICKUP && now <= pickupEnd + PICKUP_GRACE;
}

/**
 * BR-18/BR-19: đơn đã thanh toán còn lấy được khi `pickupEnd >= pickupWindowFloor(now)`
 * (chưa quá giờ kết thúc + 30 phút) – dùng để lọc "Đơn sắp lấy" ở trang chủ.
 */
export function pickupWindowFloor(now: number): number {
  return now - PICKUP_GRACE;
}

/** BR-19: qua giờ kết thúc + 30 phút mà chưa lấy ⇒ no_show. */
export function isNoShow(order: { status: string }, pickupEnd: number, now: number): boolean {
  return order.status === "paid" && now > pickupEnd + PICKUP_GRACE;
}

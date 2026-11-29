import { MINUTE } from "./time";

export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "completed",
  "no_show",
  "expired",
  "refund_pending",
  "refunded",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Các trạng thái còn "giữ" voucher đơn đầu (BR-26). */
export const VOUCHER_HOLDING_STATUSES: OrderStatus[] = ["pending_payment", "paid", "completed", "no_show"];

export const MAX_QTY = 3;
export const PAYMENT_WINDOW = 15 * MINUTE;

/** BR-11: 1–3 suất. */
export function isValidQty(qty: unknown): qty is number {
  return typeof qty === "number" && Number.isInteger(qty) && qty >= 1 && qty <= MAX_QTY;
}

function randomBytes(n: number): Uint8Array {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

/** BR-14: "E2S" + 8 ký tự hex ngẫu nhiên (crypto). */
export function generatePaymentCode(): string {
  return (
    "E2S" +
    Array.from(randomBytes(4), (x) => x.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export const PAYMENT_CODE_RE = /^E2S[0-9A-F]{8}$/;

/** BR-13: hạn thanh toán = min(lúc tạo + 15 phút, giờ kết thúc khung). */
export function paymentDeadline(createdAt: number, pickupEnd: number): number {
  return Math.min(createdAt + PAYMENT_WINDOW, pickupEnd);
}

/** BR-13: đơn chờ thanh toán đã quá hạn chưa. */
export function isPaymentExpired(order: { status: OrderStatus; expiresAt: number }, now: number): boolean {
  return order.status === "pending_payment" && now > order.expiresAt;
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Chờ thanh toán",
  paid: "Đã thanh toán",
  completed: "Đã lấy hàng",
  no_show: "Không đến lấy",
  expired: "Hết hạn thanh toán",
  refund_pending: "Đang hoàn tiền",
  refunded: "Đã hoàn tiền",
};

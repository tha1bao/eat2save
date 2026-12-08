import { MINUTE } from "./time";

export const CANCEL_BEFORE_START = 60 * MINUTE;
export const CANCEL_AFTER_PAY = 10 * MINUTE;

/**
 * BR-20: khách tự hủy đơn `paid` khi (a) còn ≥ 60 phút trước giờ bắt đầu,
 * hoặc (b) trong 10 phút đầu sau khi thanh toán.
 */
export function canCustomerCancel(
  order: { status: string; paidAt: number | null },
  pickupStart: number,
  now: number,
): boolean {
  if (order.status !== "paid" || order.paidAt == null) return false;
  return pickupStart - now >= CANCEL_BEFORE_START || now - order.paidAt <= CANCEL_AFTER_PAY;
}

/** BR-21: quán hủy được đơn đã thanh toán chưa lấy. Luôn hoàn 100%. */
export function canMerchantCancel(order: { status: string }): boolean {
  return order.status === "paid";
}

/**
 * BR-20/21 + BR-34: hủy đơn hoàn 100% **số tiền phải trả của đơn**. Phần chuyển dư (nếu có) đã nằm trong
 * "giao dịch cần xử lý tay" để admin hoàn riêng, nên không cộng vào đây (tránh hoàn phần dư hai lần).
 */
export function cancelRefundAmount(order: { amountDue: number; amountReceived: number | null }): number {
  return Math.min(order.amountDue, order.amountReceived ?? order.amountDue);
}

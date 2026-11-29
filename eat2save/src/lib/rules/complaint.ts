import { HOUR } from "./time";

export const COMPLAINT_WINDOW = 24 * HOUR;
export const COMPLAINT_SLA = 24 * HOUR;
export const MAX_COMPLAINT_PHOTOS = 3;

/** BR-22: khiếu nại trong 24 giờ sau completed, tối đa 3 ảnh. */
export function canComplain(
  order: { status: string; completedAt: number | null },
  hasComplaint: boolean,
  photoCount: number,
  now: number,
): { ok: true } | { ok: false; message: string } {
  if (order.status !== "completed" || order.completedAt == null)
    return { ok: false, message: "Chỉ khiếu nại được đơn đã lấy hàng" };
  if (hasComplaint) return { ok: false, message: "Đơn này đã có khiếu nại" };
  if (now - order.completedAt > COMPLAINT_WINDOW)
    return { ok: false, message: "Đã quá 24 giờ kể từ khi lấy hàng" };
  if (photoCount > MAX_COMPLAINT_PHOTOS) return { ok: false, message: "Tối đa 3 ảnh" };
  return { ok: true };
}

/** BR-22: hạn xử lý SLA của admin. */
export function complaintSlaDeadline(createdAt: number): number {
  return createdAt + COMPLAINT_SLA;
}

export type Fault = "merchant" | "other";

/** BR-22: số tiền hoàn hợp lệ: 1đ … số tiền khách đã trả. */
export function checkRefundAmount(amount: number, amountPaid: number): boolean {
  return Number.isInteger(amount) && amount >= 1 && amount <= amountPaid;
}

/**
 * BR-35: lỗi quán ⇒ trừ vào tiền trả quán (tối đa bằng tiền quán nhận của đơn);
 * lỗi khác ⇒ E2S chịu, không trừ.
 */
export function merchantDeduction(fault: Fault, refundAmount: number, merchantNet: number): number {
  if (fault !== "merchant") return 0;
  return Math.min(refundAmount, merchantNet);
}

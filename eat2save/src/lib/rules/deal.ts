import { HOUR, MINUTE, sameVnDay, vnDayStart } from "./time";

export type Check = { ok: true } | { ok: false; message: string };
const ok: Check = { ok: true };
const fail = (message: string): Check => ({ ok: false, message });

/** BR-07: combo phải có ít nhất 1 món. */
export function checkComboItems(items: { name: string; quantity: number }[]): Check {
  const valid = items.filter((i) => i.name.trim().length > 0 && i.quantity >= 1);
  if (valid.length === 0) return fail("Combo phải có ít nhất 1 món trong danh sách nội dung");
  return ok;
}

/**
 * BR-08: khung lấy hàng ≥ 30 phút, không giới hạn tối đa, cả hai mốc trong ngày hôm nay (VN),
 * kết thúc muộn nhất 23:59 và phải sau thời điểm đăng ít nhất 30 phút.
 */
export function checkPickupWindow(now: number, start: number, end: number): Check {
  if (!Number.isInteger(start) || !Number.isInteger(end)) return fail("Khung giờ không hợp lệ");
  if (end - start < 30 * MINUTE) return fail("Giờ kết thúc phải sau giờ bắt đầu ít nhất 30 phút");
  if (!sameVnDay(start, now) || !sameVnDay(end, now)) return fail("Khung lấy hàng phải trong ngày hôm nay");
  if (end > vnDayStart(now) + 23 * HOUR + 59 * MINUTE) return fail("Giờ kết thúc muộn nhất là 23:59");
  if (end - now < 30 * MINUTE) return fail("Giờ kết thúc phải sau thời điểm đăng ít nhất 30 phút");
  return ok;
}

export type DealState = {
  status: "open" | "closed";
  qtyRemaining: number;
  pickupEnd: number;
};

/** BR-09: deal ngừng nhận đơn khi hết suất hoặc còn < 30 phút đến hết khung. */
export function isDealOrderable(deal: DealState, now: number): boolean {
  return deal.status === "open" && deal.qtyRemaining > 0 && deal.pickupEnd - now >= 30 * MINUTE;
}

export type PickupPhase = "upcoming" | "open" | "over";

/** Khung lấy hàng so với lúc này: chưa tới / đang trong giờ lấy / đã qua (để hiện "Đang lấy" trên thẻ deal). */
export function pickupPhase(now: number, start: number, end: number): PickupPhase {
  if (now > end) return "over";
  return now >= start ? "open" : "upcoming";
}

/** BR-09: deal đóng hẳn khi qua giờ kết thúc. */
export function isDealOver(deal: Pick<DealState, "pickupEnd">, now: number): boolean {
  return now > deal.pickupEnd;
}

/** Thời điểm cuối cùng còn đặt được (dùng cho câu UPDATE điều kiện). */
export function orderCutoff(pickupEnd: number): number {
  return pickupEnd - 30 * MINUTE;
}

/** Còn ≤ 2 giờ tới giờ ngừng nhận đơn (BR-09): thẻ deal hiện "Đặt trước HH:MM", gợi ý ghi "Sắp ngừng nhận đơn" (BR-39). */
export const CLOSING_SOON = 2 * HOUR;

export function isClosingSoon(pickupEnd: number, now: number): boolean {
  const left = orderCutoff(pickupEnd) - now;
  return left > 0 && left <= CLOSING_SOON;
}

/** BR-10: số lượng mới không được nhỏ hơn số suất đã giữ/đã bán. */
export function checkReduceQty(qtyTotal: number, qtyRemaining: number, newTotal: number): Check {
  const taken = qtyTotal - qtyRemaining;
  if (!Number.isInteger(newTotal) || newTotal < 1) return fail("Số lượng phải là số nguyên ≥ 1");
  if (newTotal > qtyTotal) return fail("Chỉ được giảm số lượng, không tăng");
  if (newTotal < taken) return fail(`Đã có ${taken} suất được giữ/bán, không giảm xuống dưới mức này`);
  return ok;
}

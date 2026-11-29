import { applyBps } from "./money";
import type { Settings } from "./settings";
import { DAY, vnDayStart, vnWeekStart } from "./time";

export type Split = {
  gross: number;
  commission: number;
  paymentFee: number;
  tax: number;
  net: number;
};

/**
 * BR-24: tiền quán nhận = giá trị đơn − hoa hồng − phí thanh toán − thuế.
 * Mỗi khoản làm tròn nửa lên trước khi trừ; tổng các khoản + net = gross.
 * Giá trị đơn = giá bán × SL (trước voucher/điểm do E2S chịu – BR-33).
 */
export function splitOrder(gross: number, commissionBps: number, feeBps: number, taxBps: number): Split {
  const commission = applyBps(gross, commissionBps);
  const paymentFee = applyBps(gross, feeBps);
  const tax = applyBps(gross, taxBps);
  const net = gross - commission - paymentFee - tax;
  return { gross, commission, paymentFee, tax, net };
}

/** Thuế khấu trừ theo loại hình (BR-24). */
export function taxBpsFor(taxType: "household" | "company", settings: Pick<Settings, "householdTaxBps">): number {
  return taxType === "household" ? settings.householdTaxBps : 0;
}

/** BR-25: kỳ đối soát chứa thời điểm `ms`, theo chu kỳ cấu hình. Trả [start, end). */
export function payoutPeriodFor(ms: number, cycle: Settings["payoutCycle"]): { start: number; end: number } {
  if (cycle === "daily") {
    const start = vnDayStart(ms);
    return { start, end: start + DAY };
  }
  const week = vnWeekStart(ms);
  if (cycle === "weekly") return { start: week, end: week + 7 * DAY };
  // biweekly: neo theo tuần chẵn tính từ thứ Hai 05/01/1970 (VN).
  const anchor = vnWeekStart(4 * DAY);
  const idx = Math.floor((week - anchor) / (7 * DAY));
  const start = week - (((idx % 2) + 2) % 2) * 7 * DAY;
  return { start, end: start + 14 * DAY };
}

/**
 * BR-25 + BR-35: tổng tiền kỳ = Σ net đơn − Σ khoản trừ; không âm,
 * phần trừ còn thiếu chuyển sang kỳ sau.
 */
export function settlePeriod(nets: number[], deductions: number[]): { payable: number; carryOver: number } {
  const total = nets.reduce((a, b) => a + b, 0);
  const deduct = deductions.reduce((a, b) => a + b, 0);
  const diff = total - deduct;
  return diff >= 0 ? { payable: diff, carryOver: 0 } : { payable: 0, carryOver: -diff };
}

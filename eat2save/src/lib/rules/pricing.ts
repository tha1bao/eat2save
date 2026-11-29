import { formatVnd } from "./money";
import type { Settings } from "./settings";

export const COMBO_PRICES = { S: 25_000, M: 35_000, L: 45_000 } as const;
export type ComboSize = keyof typeof COMBO_PRICES;
export const MIN_AMOUNT_DUE = 1_000;

/**
 * BR-06: khoảng giá gốc hợp lệ cho một giá bán, tính chính xác bằng số nguyên.
 * Giảm ≥ 20% ⇔ 5·giá bán ≤ 4·giá gốc ⇔ giá gốc ≥ ceil(5p/4)
 * Giảm ≤ 40% ⇔ 5·giá bán ≥ 3·giá gốc ⇔ giá gốc ≤ floor(5p/3)
 */
export function validOriginalRange(price: number): { min: number; max: number } {
  return { min: Math.ceil((5 * price) / 4), max: Math.floor((5 * price) / 3) };
}

export type DiscountCheck = { ok: true } | { ok: false; message: string };

/** BR-06 (+ BR-33: chỉ xét giá quán đặt, không tính voucher/điểm). */
export function checkDiscount(price: number, originalPrice: number): DiscountCheck {
  if (!Number.isInteger(price) || !Number.isInteger(originalPrice) || price <= 0 || originalPrice <= 0) {
    return { ok: false, message: "Giá phải là số nguyên dương" };
  }
  if (5 * price <= 4 * originalPrice && 5 * price >= 3 * originalPrice) return { ok: true };
  const { min, max } = validOriginalRange(price);
  return {
    ok: false,
    message: `Mức giảm phải từ 20% đến 40%. Với giá bán ${formatVnd(price)}, giá gốc phải từ ${formatVnd(min)} đến ${formatVnd(max)}.`,
  };
}

export type AmountInput = {
  unitPrice: number;
  qty: number;
  /** Voucher khách được hưởng (0 nếu không có). */
  voucher: number;
  /** Số điểm khách muốn dùng. */
  pointsRequested: number;
  /** Số dư điểm hiện có. */
  pointsBalance: number;
  settings: Pick<Settings, "pointsBlock" | "pointsBlockValue" | "pointsMaxBps">;
};

export type AmountResult = {
  subtotal: number;
  voucherApplied: number;
  pointsUsed: number;
  pointsDiscount: number;
  amountDue: number;
};

/**
 * BR-16 + BR-27: số tiền phải trả = giá bán × SL − voucher − điểm quy đổi;
 * không âm, tối thiểu 1.000đ; tiền giảm bằng điểm ≤ 30% giá trị đơn, theo bội số khối điểm.
 */
export function computeAmountDue(input: AmountInput): AmountResult {
  const { unitPrice, qty, settings } = input;
  const subtotal = unitPrice * qty;
  const room = Math.max(0, subtotal - MIN_AMOUNT_DUE);
  const voucherApplied = Math.min(Math.max(0, input.voucher), room);

  const maxByPercent = Math.floor((subtotal * settings.pointsMaxBps) / 10_000);
  const maxDiscount = Math.min(maxByPercent, room - voucherApplied);
  const usablePoints = Math.min(Math.max(0, input.pointsRequested), Math.max(0, input.pointsBalance));
  let blocks = Math.floor(usablePoints / settings.pointsBlock);
  if (settings.pointsBlockValue > 0) {
    blocks = Math.min(blocks, Math.floor(maxDiscount / settings.pointsBlockValue));
  } else {
    blocks = 0;
  }
  const pointsUsed = blocks * settings.pointsBlock;
  const pointsDiscount = blocks * settings.pointsBlockValue;
  const amountDue = subtotal - voucherApplied - pointsDiscount;
  return { subtotal, voucherApplied, pointsUsed, pointsDiscount, amountDue };
}

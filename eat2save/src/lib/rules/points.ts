import type { Settings } from "./settings";
import { addVnMonths } from "./time";

/** BR-27: điểm tích khi đơn completed = floor(số tiền thực trả / 1.000) × hệ số. */
export function pointsEarned(amountPaid: number, settings: Pick<Settings, "pointsPerThousand">): number {
  if (amountPaid <= 0) return 0;
  return Math.floor(amountPaid / 1000) * settings.pointsPerThousand;
}

/** BR-27: no-show không được cộng điểm. */
export function earnsPoints(status: string): boolean {
  return status === "completed";
}

/** BR-27: toàn bộ số dư hết hạn nếu N tháng liên tiếp không có lần tích điểm. */
export function pointsExpireAt(lastEarnAt: number, settings: Pick<Settings, "pointsExpiryMonths">): number {
  return addVnMonths(lastEarnAt, settings.pointsExpiryMonths);
}

export function arePointsExpired(
  lastEarnAt: number | null,
  now: number,
  settings: Pick<Settings, "pointsExpiryMonths">,
): boolean {
  if (lastEarnAt == null) return false;
  return now >= pointsExpireAt(lastEarnAt, settings);
}

/** BR-29: trừ lại điểm khi hoàn tiền, số dư không bao giờ âm. */
export function clawbackAmount(balance: number, pointsToRevoke: number): number {
  return Math.max(0, Math.min(balance, pointsToRevoke));
}

export type LedgerKind = "earn" | "referral" | "redeem" | "return" | "clawback" | "expire";

/** Các loại bút toán tính là "có tích điểm" (gia hạn điểm). */
export const EARNING_KINDS: LedgerKind[] = ["earn", "referral"];

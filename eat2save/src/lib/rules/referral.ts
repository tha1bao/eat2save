import type { Settings } from "./settings";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateReferralCode(): string {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => ALPHABET[x % 32]).join("");
}

export type Check = { ok: true } | { ok: false; message: string };

/** BR-28: không tự giới thiệu, mỗi tài khoản chỉ được giới thiệu một lần. */
export function checkReferral(referrerId: string | null, refereeId: string, alreadyReferred: boolean): Check {
  if (!referrerId) return { ok: false, message: "Mã giới thiệu không tồn tại" };
  if (referrerId === refereeId) return { ok: false, message: "Không thể tự giới thiệu chính mình" };
  if (alreadyReferred) return { ok: false, message: "Tài khoản đã được giới thiệu trước đó" };
  return { ok: true };
}

/** BR-28: thưởng khi đơn completed đầu tiên của người mới, tối đa N lượt/tháng. */
export function referralRewardFor(
  rewardsThisMonth: number,
  settings: Pick<Settings, "referralReward" | "referralMonthlyCap">,
): number {
  return rewardsThisMonth < settings.referralMonthlyCap ? settings.referralReward : 0;
}

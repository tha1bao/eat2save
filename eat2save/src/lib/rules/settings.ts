import { z } from "zod";

// Cấu hình admin sửa được (⚙️ trong SPEC). Giá trị dưới đây là mặc định.
export const settingsSchema = z.object({
  commissionBps: z.number().int().min(0).max(5000),
  paymentFeeBps: z.number().int().min(0).max(1000),
  householdTaxBps: z.number().int().min(0).max(1000),
  firstOrderVoucher: z.number().int().min(0).max(50_000),
  pointsPerThousand: z.number().int().min(0).max(100),
  pointsBlock: z.number().int().min(1).max(10_000),
  pointsBlockValue: z.number().int().min(0).max(100_000),
  pointsMaxBps: z.number().int().min(0).max(10_000),
  pointsExpiryMonths: z.number().int().min(1).max(36),
  referralReward: z.number().int().min(0).max(10_000),
  referralMonthlyCap: z.number().int().min(0).max(1000),
  payoutCycle: z.enum(["daily", "weekly", "biweekly"]),
});

export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  commissionBps: 1500,
  paymentFeeBps: 80,
  householdTaxBps: 150,
  firstOrderVoucher: 5000,
  pointsPerThousand: 1,
  pointsBlock: 100,
  pointsBlockValue: 5000,
  pointsMaxBps: 3000,
  pointsExpiryMonths: 3,
  referralReward: 50,
  referralMonthlyCap: 20,
  payoutCycle: "weekly",
};

/** Gộp giá trị lưu trong DB với mặc định; bỏ giá trị hỏng. */
export function mergeSettings(stored: Record<string, unknown>): Settings {
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  const shape = settingsSchema.shape as Record<string, z.ZodType>;
  for (const [k, v] of Object.entries(stored)) {
    if (k in shape && shape[k]!.safeParse(v).success) out[k] = v;
  }
  return settingsSchema.parse(out);
}

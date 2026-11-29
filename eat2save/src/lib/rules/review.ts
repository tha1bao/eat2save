import { z } from "zod";
import { DAY } from "./time";

export const REVIEW_WINDOW = 7 * DAY;

export const reviewInputSchema = z.object({
  rating: z.number().int().min(1, "Chọn từ 1 đến 5 sao").max(5, "Chọn từ 1 đến 5 sao"),
  comment: z.string().trim().max(500, "Bình luận tối đa 500 ký tự").default(""),
});

/** BR-30: chỉ đơn completed, mỗi đơn 1 lần, trong 7 ngày. */
export function canReview(
  order: { status: string; completedAt: number | null },
  alreadyReviewed: boolean,
  now: number,
): boolean {
  if (order.status !== "completed" || order.completedAt == null) return false;
  if (alreadyReviewed) return false;
  return now - order.completedAt <= REVIEW_WINDOW;
}

export function averageRating(ratings: number[]): number | null {
  if (ratings.length === 0) return null;
  return Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10;
}

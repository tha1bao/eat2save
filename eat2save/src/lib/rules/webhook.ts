import { z } from "zod";
import { PAYMENT_CODE_RE } from "./order";

/** Payload webhook SePay (chỉ các trường dùng tới). */
export const sepayPayloadSchema = z.object({
  id: z.number().int().nonnegative(),
  gateway: z.string().max(100).optional().nullable(),
  transactionDate: z.string().max(40).optional().nullable(),
  accountNumber: z.string().max(40).optional().nullable(),
  code: z.string().max(64).optional().nullable(),
  content: z.string().max(1000).optional().nullable(),
  transferType: z.enum(["in", "out"]),
  transferAmount: z.number().int().nonnegative().max(1_000_000_000),
  referenceCode: z.string().max(100).optional().nullable(),
});
export type SepayPayload = z.infer<typeof sepayPayloadSchema>;

/** So sánh chuỗi an toàn thời gian (không dừng sớm khi khác). */
export function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const len = Math.max(x.length, y.length);
  for (let i = 0; i < len; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** BR-15: header `Authorization: Apikey <key>`. */
export function verifySepayAuth(header: string | null, apiKey: string): boolean {
  if (!header || !apiKey) return false;
  const m = /^Apikey\s+(.+)$/i.exec(header.trim());
  if (!m) return false;
  return timingSafeEqual(m[1]!.trim(), apiKey);
}

/** Lấy mã thanh toán từ `code`, nếu thiếu thì tìm trong nội dung chuyển khoản. */
export function extractPaymentCode(p: Pick<SepayPayload, "code" | "content">): string | null {
  const direct = p.code?.trim().toUpperCase();
  if (direct && PAYMENT_CODE_RE.test(direct)) return direct;
  const found = p.content?.toUpperCase().match(/E2S[0-9A-F]{8}/);
  return found ? found[0] : null;
}

export type WebhookDecision =
  | { action: "ignore"; reason: "not_incoming" }
  | { action: "mark_paid"; overpaid: number }
  | { action: "manual"; reason: "no_match" | "not_pending" | "underpaid" | "expired" };

/**
 * BR-15 + BR-34: quyết định xử lý một giao dịch (đã qua chống trùng).
 * Chỉ quyết định; việc chuyển trạng thái phải là UPDATE có điều kiện ở lớp dữ liệu.
 */
export function decideWebhook(
  payload: Pick<SepayPayload, "transferType" | "transferAmount">,
  order: { status: string; amountDue: number; expiresAt: number } | null,
  now: number,
): WebhookDecision {
  if (payload.transferType !== "in") return { action: "ignore", reason: "not_incoming" };
  if (!order) return { action: "manual", reason: "no_match" };
  if (order.status === "expired" || (order.status === "pending_payment" && now > order.expiresAt)) {
    return { action: "manual", reason: "expired" };
  }
  if (order.status !== "pending_payment") return { action: "manual", reason: "not_pending" };
  if (payload.transferAmount < order.amountDue) return { action: "manual", reason: "underpaid" };
  return { action: "mark_paid", overpaid: payload.transferAmount - order.amountDue };
}

/** URL ảnh VietQR của SePay. */
export function vietQrUrl(opts: { bank: string; account: string; amount: number; code: string }): string {
  const q = new URLSearchParams({
    acc: opts.account,
    bank: opts.bank,
    amount: String(opts.amount),
    des: opts.code,
  });
  return `https://qr.sepay.vn/img?${q.toString()}`;
}

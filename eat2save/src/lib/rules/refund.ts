import { z } from "zod";

/** BR-23: thông tin tài khoản khách để hoàn tiền. */
export const refundBankSchema = z.object({
  bankName: z.string().trim().min(2, "Nhập tên ngân hàng").max(60),
  bankAccount: z
    .string()
    .trim()
    .regex(/^\d{6,20}$/, "Số tài khoản chỉ gồm 6–20 chữ số"),
  bankHolder: z.string().trim().min(2, "Nhập tên chủ tài khoản").max(80),
});

export const REFUND_PROMISE = "Tiền về tài khoản trong 1–3 ngày làm việc.";

/** BR-23: admin bấm "Đã hoàn" phải kèm mã giao dịch. */
export const markRefundedSchema = z.object({
  txRef: z.string().trim().min(3, "Nhập mã giao dịch").max(100),
});

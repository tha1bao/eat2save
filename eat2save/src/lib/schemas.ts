// Schema Zod cho mọi input từ client (L-07). Thông báo lỗi tiếng Việt.
import { z } from "zod";
import { refundBankSchema } from "./rules/refund";
import { IMAGE_KEY_RE } from "./rules/upload";

const money = z
  .number({ error: "Giá phải là số" })
  .int("Giá phải là số nguyên")
  .positive("Giá phải lớn hơn 0")
  .max(10_000_000, "Giá quá lớn");
const shortText = (max: number, label: string) =>
  z.string({ error: `${label} không hợp lệ` }).trim().min(1, `Nhập ${label}`).max(max, `${label} tối đa ${max} ký tự`);
const phone = z
  .string()
  .trim()
  .regex(/^(0|\+84)\d{9,10}$/, "Số điện thoại không hợp lệ");
const hhmm = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Giờ không hợp lệ (HH:MM)");
const imageKey = z.string().regex(IMAGE_KEY_RE, "Ảnh không hợp lệ");

export const storeInputSchema = z.object({
  name: shortText(80, "tên quán"),
  type: z.enum(["bakery", "cafe", "rice"], { error: "Chọn loại quán" }),
  address: shortText(200, "địa chỉ"),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  phone,
  description: z.string().trim().max(1000, "Mô tả tối đa 1000 ký tự").default(""),
  imageKey: imageKey.nullable().optional(),
  bankName: shortText(60, "ngân hàng"),
  bankAccount: z
    .string()
    .trim()
    .regex(/^\d{6,20}$/, "Số tài khoản chỉ gồm 6–20 chữ số"),
  bankHolder: shortText(80, "tên chủ tài khoản"),
  taxType: z.enum(["household", "company"], { error: "Chọn loại hình thuế" }),
});
export type StoreInput = z.infer<typeof storeInputSchema>;

export const dealInputSchema = z
  .object({
    storeId: z.string().uuid(),
    kind: z.enum(["combo", "item"]),
    size: z.enum(["S", "M", "L"]).nullable().optional(),
    title: shortText(80, "tên deal"),
    price: money.optional(),
    originalPrice: money,
    qtyTotal: z.number().int("Số lượng phải là số nguyên").min(1, "Số lượng tối thiểu 1").max(500, "Tối đa 500 suất"),
    pickupStart: hhmm,
    pickupEnd: hhmm,
    imageKey: imageKey.nullable().optional(),
    allergyNote: z.string().trim().max(300, "Ghi chú tối đa 300 ký tự").default(""),
    items: z
      .array(z.object({ name: shortText(80, "tên món"), quantity: z.number().int().min(1).max(20) }))
      .max(20, "Tối đa 20 món")
      .default([]),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "combo" && !v.size) ctx.addIssue({ code: "custom", path: ["size"], message: "Chọn size combo" });
    if (v.kind === "item" && v.price == null)
      ctx.addIssue({ code: "custom", path: ["price"], message: "Nhập giá bán" });
  });
export type DealInput = z.infer<typeof dealInputSchema>;

export const reduceQtySchema = z.object({ qtyTotal: z.number().int().min(1).max(500) });

export const createOrderSchema = z.object({
  dealId: z.string().uuid("Deal không hợp lệ"),
  qty: z.number({ error: "Số lượng phải là số" }).int("Số lượng phải là số nguyên").min(1, "Tối thiểu 1 suất").max(3, "Tối đa 3 suất"),
  usePoints: z.number().int().min(0).max(1_000_000).default(0),
});

export const cancelOrderSchema = refundBankSchema;

export const pickupSchema = z.object({
  storeId: z.string().uuid(),
  code: z.string().trim().min(6).max(12),
});

export const complaintInputSchema = z
  .object({
    reason: z.string().trim().min(10, "Mô tả lý do ít nhất 10 ký tự").max(1000, "Tối đa 1000 ký tự"),
    photoKeys: z.array(imageKey).max(3, "Tối đa 3 ảnh").default([]),
  })
  .and(refundBankSchema);

export const resolveComplaintSchema = z.discriminatedUnion("accept", [
  z.object({
    accept: z.literal(true),
    refundAmount: z.number().int().min(1),
    fault: z.enum(["merchant", "other"], { error: "Chọn bên chịu lỗi" }),
    note: z.string().trim().max(500).default(""),
  }),
  z.object({ accept: z.literal(false), note: z.string().trim().max(500).default("") }),
]);

export const storeStatusSchema = z.object({ status: z.enum(["active", "suspended"]) });

export const referralApplySchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{8}$/, "Mã giới thiệu gồm 8 ký tự"),
});

export const payoutCreateSchema = z.object({
  storeId: z.string().uuid(),
  /** Một thời điểm bất kỳ trong kỳ cần đối soát (epoch ms). */
  at: z.number().int().positive(),
});

export const resolveManualSchema = z.object({ note: z.string().trim().min(3, "Ghi chú cách xử lý").max(500) });

export const dealFilterSchema = z.object({
  type: z.enum(["bakery", "cafe", "rice"]).optional(),
  size: z.enum(["S", "M", "L"]).optional(),
  /** Chỉ deal còn lấy được sau giờ này (HH:MM). */
  from: hhmm.optional(),
  q: z.string().trim().max(60).optional(),
});

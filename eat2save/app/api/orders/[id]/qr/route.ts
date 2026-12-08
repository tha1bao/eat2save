import { AppError } from "@/src/lib/data/common";
import { getMyOrder } from "@/src/lib/data/orders";
import { bankTransferInfo, vietQrUrl } from "@/src/lib/rules/webhook";
import { route, uuidParam } from "@/src/lib/server/api";
import { getEnv } from "@/src/lib/server/context";

// "Lưu ảnh QR": khách trả bằng chính điện thoại đang xem trang thì không quét được QR trên màn hình,
// nên tải ảnh về rồi chọn "quét từ ảnh" trong app ngân hàng. Ảnh của SePay khác origin nên thuộc tính
// `download` không có tác dụng ⇒ server lấy hộ và trả về dạng tệp đính kèm. Chỉ chủ đơn, chỉ khi đơn còn chờ trả.
export const GET = route<{ id: string }>(async ({ db, actor, now }, p) => {
  const { order } = await getMyOrder(db, actor, uuidParam.parse(p.id), now);
  if (order.status !== "pending_payment") throw new AppError(409, "Đơn không còn chờ thanh toán", "not_pending");
  const bank = bankTransferInfo(getEnv());
  if (!bank) throw new AppError(503, "Chưa nhận chuyển khoản được lúc này", "bank_missing");

  const upstream = await fetch(vietQrUrl({ bank: bank.bank, account: bank.account, amount: order.amountDue, code: order.paymentCode })).catch(() => null);
  const type = upstream?.headers.get("content-type") ?? "";
  if (!upstream?.ok || !/^image\/(png|jpeg|webp)$/.test(type)) throw new AppError(502, "Không tải được ảnh QR, vui lòng thử lại", "qr_upstream");

  const ext = type === "image/jpeg" ? "jpg" : type.slice("image/".length);
  return new Response(upstream.body, {
    headers: {
      "content-type": type,
      "content-disposition": `attachment; filename="eat2save-${order.paymentCode}.${ext}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
});

import QRCode from "qrcode";
import { notFound } from "next/navigation";
import { getMyOrder } from "@/src/lib/data/orders";
import { myComplaint, myRefund, myReview } from "@/src/lib/data/support";
import { canCustomerCancel } from "@/src/lib/rules/cancel";
import { canComplain, complaintSlaDeadline } from "@/src/lib/rules/complaint";
import { formatVnd } from "@/src/lib/rules/money";
import { REFUND_PROMISE } from "@/src/lib/rules/refund";
import { canReview } from "@/src/lib/rules/review";
import { formatVnDateTime, formatVnTime, formatVnDate } from "@/src/lib/rules/time";
import { getDb } from "@/src/lib/server/context";
import { requirePageActor } from "@/src/lib/server/page";
import { Card, Page, StatusBadge } from "@/src/components/ui";
import { CancelForm, ComplaintForm, RefundBankForm, ReviewForm } from "./OrderActions";

export const dynamic = "force-dynamic";

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requirePageActor(`/don-hang/${id}`);
  const db = getDb();
  const now = Date.now();
  const view = await getMyOrder(db, actor, id, now).catch(() => null);
  if (!view) notFound();
  const { order, deal, store } = view;
  const [refund, complaint, review] = await Promise.all([myRefund(db, actor, order.id), myComplaint(db, actor, order.id), myReview(db, actor, order.id)]);
  const qrSvg = order.status === "paid" && order.pickupCode ? await QRCode.toString(order.pickupCode, { type: "svg", margin: 1, width: 220 }) : null;

  return (
    <Page width="default" title="Chi tiết đơn" back={{ href: "/don-hang", label: "Đơn của tôi" }}>
      <div className="grid gap-4 md:grid-cols-2 md:items-start">
      <Card>
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg font-bold">
            {order.qty} × {deal.title}
          </h2>
          <StatusBadge status={order.status} />
        </div>
        <p className="text-gray-800">
          {store.name} · {store.address} · ☎ {store.phone}
        </p>
        <p className="mt-1 text-gray-800">
          Giờ lấy: <b>{formatVnTime(deal.pickupStart)}–{formatVnTime(deal.pickupEnd)}</b> ngày {formatVnDate(deal.pickupStart)}
        </p>
        <dl className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between">
            <dt>Tạm tính</dt>
            <dd>{formatVnd(order.subtotal)}</dd>
          </div>
          {order.voucherAmount > 0 && (
            <div className="flex justify-between">
              <dt>Voucher đơn đầu</dt>
              <dd>−{formatVnd(order.voucherAmount)}</dd>
            </div>
          )}
          {order.pointsDiscount > 0 && (
            <div className="flex justify-between">
              <dt>Dùng {order.pointsUsed} điểm</dt>
              <dd>−{formatVnd(order.pointsDiscount)}</dd>
            </div>
          )}
          <div className="flex justify-between font-bold">
            <dt>Đã/ cần thanh toán</dt>
            <dd>{formatVnd(order.amountDue)}</dd>
          </div>
          <div className="flex justify-between text-gray-700">
            <dt>Mã thanh toán</dt>
            <dd className="font-mono">{order.paymentCode}</dd>
          </div>
        </dl>
      </Card>

      {order.status === "paid" && order.pickupCode && (
        <Card className="text-center">
          <h2 className="font-bold">Mã lấy hàng</h2>
          <p className="my-2 font-mono text-4xl font-extrabold tracking-[0.3em] text-brand-900">{order.pickupCode}</p>
          {qrSvg && <figure role="img" aria-label={`Mã QR lấy hàng ${order.pickupCode}`} className="mx-auto w-56" dangerouslySetInnerHTML={{ __html: qrSvg }} />}
          <p className="mt-2 text-sm text-gray-800">Đưa mã này cho quán khi đến lấy. Quá 30 phút sau giờ kết thúc mà chưa lấy, đơn sẽ không được hoàn tiền.</p>
        </Card>
      )}

      {order.status === "paid" && canCustomerCancel(order, deal.pickupStart, now) && (
        <Card>
          <h2 className="font-bold">Hủy đơn</h2>
          <p className="mb-3 text-sm text-gray-800">Bạn được hoàn 100%. {REFUND_PROMISE}</p>
          <CancelForm orderId={order.id} />
        </Card>
      )}

      {refund && refund.amount > 0 && (
        <Card>
          <h2 className="font-bold">Hoàn tiền</h2>
          <p className="text-gray-800">
            Số tiền: <b>{formatVnd(refund.amount)}</b> · {refund.status === "refunded" ? `Đã hoàn lúc ${formatVnDateTime(refund.refundedAt!)} (mã GD ${refund.txRef})` : "Đang xử lý. " + REFUND_PROMISE}
          </p>
          {refund.status === "pending" && !refund.bankAccount && (
            <div className="mt-3">
              <RefundBankForm orderId={order.id} />
            </div>
          )}
        </Card>
      )}

      {order.status === "completed" && !complaint && canComplain(order, false, 0, now).ok && (
        <Card>
          <h2 className="font-bold">Có vấn đề với đơn?</h2>
          <p className="mb-3 text-sm text-gray-800">Gửi khiếu nại trong 24 giờ sau khi lấy hàng. E2S xử lý trong 24 giờ.</p>
          <ComplaintForm orderId={order.id} />
        </Card>
      )}
      {complaint && (
        <Card>
          <h2 className="font-bold">Khiếu nại</h2>
          <p className="text-gray-800">
            {complaint.status === "open"
              ? `Đang chờ xử lý (hạn ${formatVnDateTime(complaintSlaDeadline(complaint.createdAt))}).`
              : complaint.status === "accepted"
                ? `Đã chấp nhận, hoàn ${formatVnd(complaint.refundAmount ?? 0)}.`
                : "Không được chấp nhận."}
            {complaint.adminNote && ` Ghi chú: ${complaint.adminNote}`}
          </p>
        </Card>
      )}

      {canReview(order, !!review, now) && (
        <Card>
          <h2 className="font-bold">Đánh giá quán</h2>
          <ReviewForm orderId={order.id} />
        </Card>
      )}
      {review && (
        <Card>
          <h2 className="font-bold">Đánh giá của bạn</h2>
          <p aria-label={`${review.rating} trên 5 sao`}>
            {"★".repeat(review.rating)}
            {"☆".repeat(5 - review.rating)}
          </p>
          {review.comment && <p className="text-gray-900">{review.comment}</p>}
        </Card>
      )}
      </div>
    </Page>
  );
}

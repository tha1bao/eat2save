import { notFound, redirect } from "next/navigation";
import { getMyOrder } from "@/src/lib/data/orders";
import { formatVnd } from "@/src/lib/rules/money";
import { vietQrUrl } from "@/src/lib/rules/webhook";
import { getDb, getEnv } from "@/src/lib/server/context";
import { requirePageActor } from "@/src/lib/server/page";
import { Card, Page } from "@/src/components/ui";
import { PaymentWatcher } from "./PaymentWatcher";

export const dynamic = "force-dynamic";

export default async function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requirePageActor(`/thanh-toan/${id}`);
  const view = await getMyOrder(getDb(), actor, id, Date.now()).catch(() => null);
  if (!view) notFound();
  const { order, deal, store } = view;
  if (order.status !== "pending_payment" && order.status !== "expired") redirect(`/don-hang/${order.id}`);
  const env = getEnv();
  const qr = vietQrUrl({ bank: String(env.SEPAY_BANK_CODE), account: String(env.SEPAY_BANK_ACCOUNT), amount: order.amountDue, code: order.paymentCode });

  return (
    <Page width="default" title="Thanh toán VietQR" back={{ href: `/deal/${deal.id}`, label: "Quay lại deal" }}>
      <Card>
        <p className="text-gray-800">
          {order.qty} × {deal.title} · {store.name}
        </p>
        <p className="mt-1 text-3xl font-extrabold text-brand-900">{formatVnd(order.amountDue)}</p>
        {order.status === "expired" ? (
          <p role="alert" className="mt-4 rounded-xl bg-gray-100 p-3 font-semibold text-gray-900">
            Đơn đã hết hạn thanh toán, suất đã được trả lại. Nếu bạn đã lỡ chuyển khoản, E2S sẽ hoàn tiền trong 1–3 ngày làm việc.
          </p>
        ) : (
          <>
            <div className="md:mt-4 md:grid md:grid-cols-2 md:items-start md:gap-6">
            <img src={qr} alt={`Mã VietQR chuyển ${formatVnd(order.amountDue)}, nội dung ${order.paymentCode}`} className="mx-auto mt-4 w-full max-w-[min(20rem,100%)] rounded-xl border md:mt-0" />
            <div className="min-w-0">
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm md:mt-0">
              <dt className="text-gray-700">Ngân hàng</dt>
              <dd className="font-semibold">{String(env.SEPAY_BANK_CODE)}</dd>
              <dt className="text-gray-700">Số tài khoản</dt>
              <dd className="font-semibold">{String(env.SEPAY_BANK_ACCOUNT)}</dd>
              <dt className="text-gray-700">Chủ tài khoản</dt>
              <dd className="font-semibold">{String(env.SEPAY_ACCOUNT_NAME)}</dd>
              <dt className="text-gray-700">Nội dung CK</dt>
              <dd className="font-mono text-lg font-bold tracking-wider text-brand-900">{order.paymentCode}</dd>
            </dl>
            <p className="mt-3 text-sm text-gray-800">Giữ nguyên nội dung chuyển khoản để hệ thống tự xác nhận.</p>
            <PaymentWatcher orderId={order.id} expiresAt={order.expiresAt} />
            </div>
            </div>
          </>
        )}
      </Card>
    </Page>
  );
}

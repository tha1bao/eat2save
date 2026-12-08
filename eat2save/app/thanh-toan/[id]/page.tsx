import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { getMyOrder } from "@/src/lib/data/orders";
import { logSafe } from "@/src/lib/log";
import { formatVnd } from "@/src/lib/rules/money";
import { bankTransferInfo, vietQrUrl } from "@/src/lib/rules/webhook";
import { getDb, getEnv } from "@/src/lib/server/context";
import { requirePageActor } from "@/src/lib/server/page";
import { CopyButton } from "@/src/components/CopyButton";
import { Icon } from "@/src/components/icons";
import { Card, Page } from "@/src/components/ui";
import { PaymentWatcher } from "./PaymentWatcher";

export const dynamic = "force-dynamic";

/** Một dòng thông tin chuyển khoản, có nút sao chép ngay cạnh giá trị (chuyển tay trên chính điện thoại này). */
function Row({ label, children, copy }: { label: string; children: ReactNode; copy?: { text: string; label: string } }) {
  return (
    <div className="px-3 py-1.5">
      <dt className="text-xs text-gray-700">{label}</dt>
      <dd className="flex min-h-11 items-center justify-between gap-2">
        <span className="min-w-0">{children}</span>
        {copy && <CopyButton text={copy.text} label={copy.label} compact />}
      </dd>
    </div>
  );
}

export default async function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requirePageActor(`/thanh-toan/${id}`);
  const now = Date.now();
  const view = await getMyOrder(getDb(), actor, id, now).catch(() => null);
  if (!view) notFound();
  const { order, deal, store } = view;
  if (order.status !== "pending_payment" && order.status !== "expired") redirect(`/don-hang/${order.id}`);
  const bank = bankTransferInfo(getEnv());
  if (!bank && order.status === "pending_payment") logSafe("thanh toán: thiếu/sai SEPAY_BANK_CODE, SEPAY_BANK_ACCOUNT, SEPAY_ACCOUNT_NAME", undefined, "error");
  const amount = formatVnd(order.amountDue);

  return (
    <Page width="default" title="Thanh toán VietQR" back={{ href: `/deal/${deal.id}`, label: "Quay lại deal" }}>
      <Card>
        <p className="text-gray-800">
          {order.qty} × {deal.title} · {store.name}
        </p>
        <p className="mt-1 text-3xl font-extrabold text-brand-900">{amount}</p>
        {order.status === "expired" ? (
          <p role="alert" className="mt-4 rounded-xl bg-gray-100 p-3 font-semibold text-gray-900">
            Đơn đã hết hạn thanh toán, suất đã được trả lại. Nếu bạn đã lỡ chuyển khoản, E2S sẽ hoàn tiền trong 1–3 ngày làm việc.
          </p>
        ) : !bank ? (
          <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 font-semibold text-amber-900">
            Chưa nhận chuyển khoản được: tài khoản nhận tiền của Eat2Save đang được cài đặt. Bạn đừng chuyển tiền lúc này – đơn sẽ tự hủy sau 15 phút và trả lại suất.
          </p>
        ) : (
          <>
            {/* Đồng hồ + trạng thái ở ngay đầu: khách biết còn bao lâu mà không phải cuộn. */}
            <PaymentWatcher orderId={order.id} expiresAt={order.expiresAt} serverNow={now} />

            <div className="mt-4 md:grid md:grid-cols-2 md:items-start md:gap-6">
              <section aria-labelledby="quet-qr" className="text-center">
                <h2 id="quet-qr" className="font-bold text-gray-900">
                  Quét mã bằng app ngân hàng
                </h2>
                <img
                  src={vietQrUrl({ bank: bank.bank, account: bank.account, amount: order.amountDue, code: order.paymentCode })}
                  alt={`Mã VietQR chuyển ${amount}, nội dung ${order.paymentCode}`}
                  className="mx-auto mt-2 w-full max-w-[min(16rem,100%)] rounded-xl border md:max-w-[min(20rem,100%)]"
                />
                <a
                  href={`/api/orders/${order.id}/qr`}
                  download={`eat2save-${order.paymentCode}.png`}
                  className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-brand-700 bg-white px-4 font-semibold text-brand-800 hover:bg-brand-50"
                >
                  <Icon name="download" className="size-5" />
                  Lưu ảnh QR
                </a>
                <p className="mx-auto mt-2 max-w-sm text-sm text-gray-700">
                  Trả bằng chính điện thoại này? Lưu ảnh (hoặc nhấn giữ ảnh QR) rồi chọn “Quét từ ảnh” trong app ngân hàng.
                </p>
              </section>

              <section aria-labelledby="chuyen-tay" className="mt-6 md:mt-0">
                <h2 id="chuyen-tay" className="font-bold text-gray-900">
                  Hoặc chuyển khoản thủ công
                </h2>
                <dl className="mt-2 divide-y divide-gray-100 rounded-xl border border-gray-200 text-sm">
                  <Row label="Ngân hàng">
                    <b>{bank.bank}</b>
                  </Row>
                  <Row label="Số tài khoản" copy={{ text: bank.account, label: "Sao chép số tài khoản" }}>
                    <b className="font-mono text-base">{bank.account}</b>
                  </Row>
                  <Row label="Chủ tài khoản">
                    <b>{bank.holder}</b>
                  </Row>
                  <Row label="Số tiền" copy={{ text: String(order.amountDue), label: "Sao chép số tiền" }}>
                    <b className="text-base">{amount}</b>
                  </Row>
                  <Row label="Nội dung chuyển khoản (bắt buộc)" copy={{ text: order.paymentCode, label: "Sao chép nội dung chuyển khoản" }}>
                    <b className="font-mono text-lg tracking-wider text-brand-900">{order.paymentCode}</b>
                  </Row>
                </dl>
                <p className="mt-3 text-sm text-gray-800">
                  Ghi đúng nội dung <b className="font-mono">{order.paymentCode}</b> để hệ thống tự xác nhận. Chuyển xong, quay lại trang này: mã lấy hàng hiện ra ngay khi tiền về.
                </p>
              </section>
            </div>
          </>
        )}
      </Card>
    </Page>
  );
}

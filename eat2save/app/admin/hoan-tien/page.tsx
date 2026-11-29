import { adminListRefunds } from "@/src/lib/data/support";
import { formatVnd } from "@/src/lib/rules/money";
import { formatVnDateTime } from "@/src/lib/rules/time";
import { getDb } from "@/src/lib/server/context";
import { requirePageRole } from "@/src/lib/server/page";
import { Card, Empty, Page } from "@/src/components/ui";
import { AdminNav } from "../AdminNav";
import { TxRefForm } from "../AdminActions";

export const dynamic = "force-dynamic";

const REASON = { customer_cancel: "Khách hủy", merchant_cancel: "Quán hủy", complaint: "Khiếu nại", admin: "Admin" } as const;

export default async function AdminRefunds() {
  const actor = await requirePageRole("admin", "/admin/hoan-tien");
  // Bỏ các dòng hoàn 0đ (khiếu nại chưa xử lý / bị từ chối).
  const rows = (await adminListRefunds(getDb(), actor)).filter((r) => r.refund.amount > 0);
  return (
    <Page title="Hoàn tiền">
      <AdminNav current="/admin/hoan-tien" />
      <p className="mb-3 text-sm text-gray-800">Chuyển khoản tay rồi nhập mã giao dịch. Cam kết với khách: 1–3 ngày làm việc.</p>
      {rows.length === 0 ? (
        <Empty>Không có yêu cầu hoàn tiền.</Empty>
      ) : (
        <ul className="auto-grid" style={{ ["--min" as string]: "22rem" }}>
          {rows.map(({ refund: r, paymentCode, customerEmail }) => (
            <li key={r.id}>
              <Card>
                <p className="font-bold">
                  {formatVnd(r.amount)} · {REASON[r.reason]} · {paymentCode}
                </p>
                <p className="text-sm text-gray-800">
                  {customerEmail} · tạo {formatVnDateTime(r.createdAt)}
                </p>
                <p className="text-sm text-gray-900">
                  {r.bankAccount ? `Chuyển tới: ${r.bankName} ${r.bankAccount} – ${r.bankHolder}` : "Khách chưa gửi thông tin tài khoản"}
                </p>
                {r.status === "refunded" ? (
                  <p className="text-sm font-semibold text-brand-800">
                    Đã hoàn {formatVnDateTime(r.refundedAt!)} · mã GD {r.txRef}
                  </p>
                ) : (
                  r.bankAccount && <TxRefForm url={`/api/admin/refunds/${r.id}/done`} label="Đã hoàn" />
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

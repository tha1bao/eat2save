import { adminListComplaints } from "@/src/lib/data/support";
import { complaintSlaDeadline } from "@/src/lib/rules/complaint";
import { formatVnd } from "@/src/lib/rules/money";
import { formatVnDateTime } from "@/src/lib/rules/time";
import { getDb } from "@/src/lib/server/context";
import { requirePageRole } from "@/src/lib/server/page";
import { Card, Empty, Page } from "@/src/components/ui";
import { AdminNav } from "../AdminNav";
import { ResolveComplaint } from "../AdminActions";

export const dynamic = "force-dynamic";

export default async function AdminComplaints() {
  const actor = await requirePageRole("admin", "/admin/khieu-nai");
  const rows = await adminListComplaints(getDb(), actor);
  const now = Date.now();
  return (
    <Page title="Khiếu nại">
      <AdminNav current="/admin/khieu-nai" />
      {rows.length === 0 ? (
        <Empty>Chưa có khiếu nại.</Empty>
      ) : (
        <ul className="auto-grid" style={{ ["--min" as string]: "24rem" }}>
          {rows.map(({ complaint: c, order, storeName, dealTitle, customerEmail }) => {
            const sla = complaintSlaDeadline(c.createdAt);
            const photos = JSON.parse(c.photoKeys) as string[];
            const max = order.amountReceived != null ? Math.min(order.amountReceived, order.amountDue) : order.amountDue;
            return (
              <li key={c.id}>
                <Card>
                  <p className="font-bold">
                    {order.qty} × {dealTitle} · {storeName}
                  </p>
                  <p className="text-sm text-gray-800">
                    {customerEmail} · {order.paymentCode} · gửi {formatVnDateTime(c.createdAt)} · đã trả {formatVnd(max)}
                  </p>
                  {c.status === "open" ? (
                    <p className={`text-sm font-semibold ${now > sla ? "text-red-800" : "text-amber-900"}`}>
                      {now > sla ? "Quá hạn SLA 24h!" : `Hạn xử lý: ${formatVnDateTime(sla)}`}
                    </p>
                  ) : (
                    <p className="text-sm font-semibold text-gray-900">
                      {c.status === "accepted" ? `Đã chấp nhận, hoàn ${formatVnd(c.refundAmount ?? 0)} (lỗi: ${c.fault === "merchant" ? "quán" : "khác"})` : "Đã từ chối"}
                    </p>
                  )}
                  <p className="mt-2 whitespace-pre-wrap text-gray-900">{c.reason}</p>
                  {photos.length > 0 && (
                    <div className="mt-2 flex gap-2">
                      {photos.map((k, i) => (
                        <a key={k} href={`/img/${k}`} target="_blank" rel="noreferrer">
                          <img src={`/img/${k}`} alt={`Ảnh khiếu nại ${i + 1}`} className="h-20 w-20 rounded-lg object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                  {c.status === "open" && <ResolveComplaint complaintId={c.id} max={max} />}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}

import { adminListManual } from "@/src/lib/data/support";
import { formatVnd } from "@/src/lib/rules/money";
import { formatVnDateTime } from "@/src/lib/rules/time";
import { getDb } from "@/src/lib/server/context";
import { requirePageRole } from "@/src/lib/server/page";
import { Card, Empty, Page } from "@/src/components/ui";
import { AdminNav } from "../AdminNav";
import { ResolveManual } from "../AdminActions";

export const dynamic = "force-dynamic";

const REASON = {
  no_match: "Không khớp mã đơn",
  not_pending: "Đơn không còn chờ thanh toán",
  underpaid: "Chuyển thiếu",
  expired: "Đơn đã hết hạn",
  overpaid: "Chuyển dư (hoàn phần dư)",
} as const;

export default async function AdminManual() {
  const actor = await requirePageRole("admin", "/admin/giao-dich");
  const rows = await adminListManual(getDb(), actor);
  return (
    <Page title="Giao dịch cần xử lý tay">
      <AdminNav current="/admin/giao-dich" />
      {rows.length === 0 ? (
        <Empty>Không có giao dịch cần xử lý.</Empty>
      ) : (
        <ul className="auto-grid" style={{ ["--min" as string]: "22rem" }}>
          {rows.map((t) => (
            <li key={t.id}>
              <Card>
                <p className="font-bold">
                  {formatVnd(t.amount)} · {REASON[t.reason]}
                </p>
                <p className="text-sm text-gray-800">
                  SePay #{t.sepayId} · mã {t.paymentCode ?? "—"} · {formatVnDateTime(t.createdAt)}
                </p>
                {t.status === "resolved" ? <p className="text-sm font-semibold text-brand-800">Đã xử lý: {t.note}</p> : <ResolveManual id={t.id} />}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

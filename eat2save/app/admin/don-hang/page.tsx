import Link from "next/link";
import { adminListOrders } from "@/src/lib/data/orders";
import { formatVnd } from "@/src/lib/rules/money";
import { ORDER_STATUSES, STATUS_LABEL, type OrderStatus } from "@/src/lib/rules/order";
import { formatVnDateTime } from "@/src/lib/rules/time";
import { getDb } from "@/src/lib/server/context";
import { requirePageRole } from "@/src/lib/server/page";
import { Card, Empty, Page, StatusBadge } from "@/src/components/ui";
import { AdminNav } from "../AdminNav";

export const dynamic = "force-dynamic";

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const actor = await requirePageRole("admin", "/admin/don-hang");
  const { status } = await searchParams;
  const st = (ORDER_STATUSES as readonly string[]).includes(status ?? "") ? (status as OrderStatus) : undefined;
  const rows = await adminListOrders(getDb(), actor, st);
  return (
    <Page title="Đơn hàng">
      <AdminNav current="/admin/don-hang" />
      <nav aria-label="Lọc trạng thái" className="mb-3 flex flex-wrap gap-2 text-sm">
        <Link href="/admin/don-hang" className={`underline ${!st ? "font-bold" : ""}`} aria-current={!st ? "page" : undefined}>
          Tất cả
        </Link>
        {ORDER_STATUSES.map((s) => (
          <Link key={s} href={`/admin/don-hang?status=${s}`} className={`underline ${st === s ? "font-bold" : ""}`} aria-current={st === s ? "page" : undefined}>
            {STATUS_LABEL[s]}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <Empty>Không có đơn.</Empty>
      ) : (
        <ul className="auto-grid" style={{ ["--min" as string]: "22rem" }}>
          {rows.map(({ order, deal, store, customerEmail }) => (
            <li key={order.id}>
              <Card>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">
                    {order.qty} × {deal.title} · {store.name}
                  </p>
                  <StatusBadge status={order.status} />
                </div>
                <p className="text-sm text-gray-800">
                  {order.paymentCode} · {customerEmail} · {formatVnDateTime(order.createdAt)} · cần {formatVnd(order.amountDue)}
                  {order.amountReceived != null && ` · nhận ${formatVnd(order.amountReceived)}`}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

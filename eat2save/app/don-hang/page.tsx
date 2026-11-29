import Link from "next/link";
import { listMyOrders } from "@/src/lib/data/orders";
import { formatVnd } from "@/src/lib/rules/money";
import { formatVnDate, formatVnTime } from "@/src/lib/rules/time";
import { getDb } from "@/src/lib/server/context";
import { requirePageActor } from "@/src/lib/server/page";
import { Card, Empty, Page, StatusBadge } from "@/src/components/ui";

export const dynamic = "force-dynamic";

export default async function MyOrders() {
  const actor = await requirePageActor("/don-hang");
  const orders = await listMyOrders(getDb(), actor);
  return (
    <Page title="Đơn của tôi">
      {orders.length === 0 ? (
        <Empty>
          Bạn chưa có đơn nào.{" "}
          <Link href="/" className="font-semibold text-brand-800 underline">
            Xem deal hôm nay
          </Link>
        </Empty>
      ) : (
        <ul className="auto-grid" style={{ ["--min" as string]: "20rem" }}>
          {orders.map(({ order, deal, store }) => (
            <li key={order.id}>
              <Card>
                <div className="flex items-start justify-between gap-2">
                  <Link href={order.status === "pending_payment" ? `/thanh-toan/${order.id}` : `/don-hang/${order.id}`} className="font-bold text-gray-900 underline-offset-2 hover:underline">
                    {order.qty} × {deal.title}
                  </Link>
                  <StatusBadge status={order.status} />
                </div>
                <p className="text-sm text-gray-700">
                  {store.name} · lấy {formatVnTime(deal.pickupStart)}–{formatVnTime(deal.pickupEnd)} {formatVnDate(deal.pickupStart)}
                </p>
                <p className="mt-1 font-semibold">{formatVnd(order.amountDue)}</p>
                {order.status === "paid" && order.pickupCode && (
                  <p className="mt-1">
                    Mã lấy hàng: <span className="font-mono text-lg font-bold tracking-widest text-brand-900">{order.pickupCode}</span>
                  </p>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

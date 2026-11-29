import { listStoreOrders } from "@/src/lib/data/orders";
import { canMerchantCancel } from "@/src/lib/rules/cancel";
import { formatVnd } from "@/src/lib/rules/money";
import { DAY, formatVnDateTime, formatVnTime, vnDayStart } from "@/src/lib/rules/time";
import { merchantContext } from "@/src/lib/server/merchant";
import { Card, Empty, Page, StatusBadge } from "@/src/components/ui";
import { StoreSwitcher } from "@/src/components/StoreSwitcher";
import { MerchantCancel } from "./MerchantCancel";

export const dynamic = "force-dynamic";

export default async function StoreOrders({ searchParams }: { searchParams: Promise<{ store?: string }> }) {
  const { store: sp } = await searchParams;
  const { actor, db, stores, store } = await merchantContext("/quan/don-hang", sp);
  const now = Date.now();
  const orders = await listStoreOrders(db, actor, store.id, vnDayStart(now) - 6 * DAY);
  return (
    <Page title="Đơn hàng (7 ngày)">
      <StoreSwitcher stores={stores} current={store} action="/quan/don-hang" />
      {orders.length === 0 ? (
        <Empty>Chưa có đơn nào.</Empty>
      ) : (
        <ul className="auto-grid" style={{ ["--min" as string]: "20rem" }}>
          {orders.map(({ order, deal, customerName }) => (
            <li key={order.id}>
              <Card>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">
                    {order.qty} × {deal.title}
                  </p>
                  <StatusBadge status={order.status} />
                </div>
                <p className="text-sm text-gray-800">
                  {customerName} · đặt {formatVnDateTime(order.createdAt)} · lấy {formatVnTime(deal.pickupStart)}–{formatVnTime(deal.pickupEnd)} · {formatVnd(order.subtotal)}
                </p>
                {order.status === "paid" && canMerchantCancel(order) && <MerchantCancel orderId={order.id} />}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

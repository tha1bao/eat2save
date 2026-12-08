import Link from "next/link";
import { listMyOrders } from "@/src/lib/data/orders";
import { formatVnd } from "@/src/lib/rules/money";
import { formatVnDate, formatVnTime } from "@/src/lib/rules/time";
import { getDb } from "@/src/lib/server/context";
import { requirePageActor } from "@/src/lib/server/page";
import { Empty, Page, StatusBadge } from "@/src/components/ui";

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
              {/* Cả thẻ bấm được (link kéo giãn) – trước đây chỉ dòng tên món là link, khó bấm trên điện thoại. */}
              <article className="relative h-full rounded-2xl border border-green-100 bg-white p-3.5 shadow-sm transition-colors hover:border-brand-600 has-[a:focus-visible]:outline has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-blue-700 sm:p-4">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-bold text-gray-900">
                    <Link href={order.status === "pending_payment" ? `/thanh-toan/${order.id}` : `/don-hang/${order.id}`} className="after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none">
                      {order.qty} × {deal.title}
                    </Link>
                  </h2>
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
                {order.status === "pending_payment" && <p className="mt-1 text-sm font-semibold text-amber-900">Chưa chuyển khoản – bấm để tiếp tục thanh toán</p>}
              </article>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

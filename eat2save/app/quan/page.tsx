import Link from "next/link";
import { listStoreDealsToday } from "@/src/lib/data/deals";
import { listStoreOrders } from "@/src/lib/data/orders";
import { formatVnd } from "@/src/lib/rules/money";
import { formatVnTime, vnDayStart } from "@/src/lib/rules/time";
import { merchantContext } from "@/src/lib/server/merchant";
import { Card, Empty, LinkButton, Page, Stat } from "@/src/components/ui";
import { StoreSwitcher } from "@/src/components/StoreSwitcher";
import { DealControls, RepostButton } from "./DealControls";

export const dynamic = "force-dynamic";

const DEAL_STATUS = { open: "Đang mở", closed: "Đã đóng", sold_out: "Hết suất" } as Record<string, string>;

export default async function MerchantHome({ searchParams }: { searchParams: Promise<{ store?: string }> }) {
  const { store: sp } = await searchParams;
  const { actor, db, stores, store } = await merchantContext("/quan", sp);
  const now = Date.now();
  const [deals, orders] = await Promise.all([listStoreDealsToday(db, actor, store.id, now), listStoreOrders(db, actor, store.id, vnDayStart(now))]);
  const paid = orders.filter((o) => o.order.status === "paid");
  const done = orders.filter((o) => o.order.status === "completed");
  const q = `?store=${store.id}`;

  return (
    <Page title="Hôm nay">
      <StoreSwitcher stores={stores} current={store} action="/quan" />
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Chờ lấy" value={paid.length} />
        <Stat label="Đã lấy" value={done.length} />
        <Stat label="Doanh số" value={formatVnd(done.reduce((a, o) => a + o.order.subtotal, 0))} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <LinkButton href={`/quan/dang-deal${q}`}>➕ Đăng deal</LinkButton>
        <LinkButton href={`/quan/quet-ma${q}`} variant="secondary">
          📷 Nhập mã lấy hàng
        </LinkButton>
        <RepostButton storeId={store.id} />
      </div>

      <h2 className="mb-2 mt-6 text-xl font-bold">Deal hôm nay</h2>
      {deals.length === 0 ? (
        <Empty>Chưa có deal nào hôm nay. Bấm “Đăng deal” hoặc “Đăng lại deal hôm qua”.</Empty>
      ) : (
        <ul className="auto-grid" style={{ ["--min" as string]: "18rem" }}>
          {deals.map((d) => (
            <li key={d.id}>
              <Card>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold">{d.title}</p>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-900">{d.status === "open" && d.qtyRemaining === 0 ? "Hết suất" : (DEAL_STATUS[d.status] ?? d.status)}</span>
                </div>
                <p className="text-sm text-gray-800">
                  {formatVnd(d.price)} (gốc {formatVnd(d.originalPrice)}) · lấy {formatVnTime(d.pickupStart)}–{formatVnTime(d.pickupEnd)}
                </p>
                <p className="text-sm text-gray-800">
                  Đã bán {d.qtyTotal - d.qtyRemaining}/{d.qtyTotal} · còn {d.qtyRemaining}
                </p>
                {d.status === "open" && <DealControls dealId={d.id} qtyTotal={d.qtyTotal} sold={d.qtyTotal - d.qtyRemaining} />}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-2 mt-6 text-xl font-bold">Đơn chờ lấy</h2>
      {paid.length === 0 ? (
        <Empty>Chưa có đơn chờ lấy.</Empty>
      ) : (
        <ul className="auto-grid" style={{ ["--min" as string]: "18rem" }}>
          {paid.map(({ order, deal, customerName }) => (
            <li key={order.id}>
              <Card>
                <p className="font-semibold">
                  {order.qty} × {deal.title}
                </p>
                <p className="text-sm text-gray-800">
                  {customerName} · lấy {formatVnTime(deal.pickupStart)}–{formatVnTime(deal.pickupEnd)}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-sm">
        <Link href={`/quan/cai-dat${q}`} className="font-semibold text-brand-800 underline">
          Sửa thông tin quán
        </Link>{" "}
        ·{" "}
        <Link href="/quan/dang-ky" className="font-semibold text-brand-800 underline">
          Thêm quán khác
        </Link>{" "}
        ·{" "}
        <Link href="/tai-khoan" className="font-semibold text-brand-800 underline">
          Tài khoản
        </Link>
      </p>
    </Page>
  );
}

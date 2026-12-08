import { merchantRevenue } from "@/src/lib/data/payouts";
import { myStoreReviews, storeRatings } from "@/src/lib/data/support";
import { formatVnd } from "@/src/lib/rules/money";
import { formatVnDate } from "@/src/lib/rules/time";
import { merchantContext } from "@/src/lib/server/merchant";
import { Card, Page, Stat } from "@/src/components/ui";
import { StoreSwitcher } from "@/src/components/StoreSwitcher";

export const dynamic = "force-dynamic";

export default async function Revenue({ searchParams }: { searchParams: Promise<{ store?: string }> }) {
  const { store: sp } = await searchParams;
  const { actor, db, stores, store } = await merchantContext("/quan/doanh-thu", sp);
  const [r, reviews, ratings] = await Promise.all([merchantRevenue(db, actor, store.id), myStoreReviews(db, actor, store.id), storeRatings(db, [store.id])]);
  const rating = ratings.get(store.id);
  return (
    <Page title="Doanh thu & đối soát">
      <StoreSwitcher stores={stores} current={store} action="/quan/doanh-thu" />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        <Stat label="Doanh số (đã giao + vắng mặt)" value={formatVnd(r.totals.gross)} />
        <Stat label="Thực nhận" value={formatVnd(r.totals.net)} />
        <Stat label="Chờ đối soát" value={formatVnd(r.unpaidNet)} />
        <Stat label="Khoản trừ khiếu nại chờ" value={formatVnd(r.pendingDeductions)} />
        <Stat label="Đơn đã giao / vắng" value={`${r.completed} / ${r.noShow}`} />
        <Stat label="Đánh giá" value={rating ? `★ ${rating.avg} (${rating.count})` : "—"} />
      </div>
      <Card className="mt-4">
        <h2 className="font-bold">Cách tính</h2>
        <p className="mt-1 text-sm text-gray-900">
          Thực nhận = doanh số − hoa hồng E2S ({formatVnd(r.totals.commission)}) − phí thanh toán ({formatVnd(r.totals.paymentFee)}) − thuế khấu trừ ({formatVnd(r.totals.tax)}). Voucher và điểm do E2S chịu, không trừ vào quán.
        </p>
      </Card>
      <h2 className="mb-2 mt-6 text-xl font-bold">Các kỳ đối soát</h2>
      <Card>
        {r.periods.length === 0 ? (
          <p className="text-gray-800">Chưa có kỳ đối soát nào.</p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Các kỳ đối soát</caption>
              <thead>
                <tr className="text-left text-gray-700">
                  <th scope="col" className="py-1">Kỳ</th>
                  <th scope="col">Đơn</th>
                  <th scope="col">Doanh số</th>
                  <th scope="col">Trừ</th>
                  <th scope="col">Thực trả</th>
                  <th scope="col">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {r.periods.map((p) => (
                  <tr key={p.id} className="border-t">
                    <td className="py-1">
                      {formatVnDate(p.periodStart)}–{formatVnDate(p.periodEnd - 1)}
                    </td>
                    <td>{p.orderCount}</td>
                    <td>{formatVnd(p.gross)}</td>
                    <td>{formatVnd(p.commission + p.paymentFee + p.tax + p.deductions)}</td>
                    <td className="font-semibold">{formatVnd(p.payable)}</td>
                    <td>{p.status === "paid" ? `Đã chuyển (${p.txRef})` : "Chờ chuyển"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <h2 className="mb-2 mt-6 text-xl font-bold">Đánh giá gần đây</h2>
      <ul className="auto-grid" style={{ ["--min" as string]: "18rem" }}>
        {reviews.map((rv, i) => (
          <li key={i}>
            <Card>
              <p aria-label={`${rv.rating} trên 5 sao`}>
                {"★".repeat(rv.rating)}
                {"☆".repeat(5 - rv.rating)} <span className="text-sm text-gray-700">{formatVnDate(rv.createdAt)}</span>
              </p>
              {rv.comment && <p className="text-gray-900">{rv.comment}</p>}
            </Card>
          </li>
        ))}
      </ul>
    </Page>
  );
}

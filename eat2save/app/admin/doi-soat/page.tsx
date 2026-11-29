import { adminListPayouts } from "@/src/lib/data/payouts";
import { adminListStores } from "@/src/lib/data/stores";
import { formatVnd } from "@/src/lib/rules/money";
import { formatVnDate } from "@/src/lib/rules/time";
import { getDb } from "@/src/lib/server/context";
import { requirePageRole } from "@/src/lib/server/page";
import { Card, Empty, Page } from "@/src/components/ui";
import { AdminNav } from "../AdminNav";
import { CreatePayout, TxRefForm } from "../AdminActions";

export const dynamic = "force-dynamic";

export default async function AdminPayouts() {
  const actor = await requirePageRole("admin", "/admin/doi-soat");
  const db = getDb();
  const [rows, stores] = await Promise.all([adminListPayouts(db, actor), adminListStores(db, actor)]);
  return (
    <Page title="Đối soát quán">
      <AdminNav current="/admin/doi-soat" />
      <Card>
        <h2 className="mb-2 font-bold">Tạo bảng đối soát</h2>
        <CreatePayout stores={stores.filter((s) => s.store.status !== "pending").map((s) => ({ id: s.store.id, name: s.store.name }))} />
      </Card>
      <h2 className="mb-2 mt-6 text-xl font-bold">Các kỳ</h2>
      {rows.length === 0 ? (
        <Empty>Chưa có kỳ đối soát.</Empty>
      ) : (
        <ul className="auto-grid" style={{ ["--min" as string]: "24rem" }}>
          {rows.map(({ period: p, storeName, bankName, bankAccount, bankHolder }) => (
            <li key={p.id}>
              <Card>
                <p className="font-bold">
                  {storeName} · {formatVnDate(p.periodStart)}–{formatVnDate(p.periodEnd - 1)}
                </p>
                <p className="text-sm text-gray-800">
                  {p.orderCount} đơn · doanh số {formatVnd(p.gross)} · hoa hồng {formatVnd(p.commission)} · phí TT {formatVnd(p.paymentFee)} · thuế {formatVnd(p.tax)} · trừ khiếu nại {formatVnd(p.deductions)}
                  {p.carryOver > 0 && ` · chuyển kỳ sau ${formatVnd(p.carryOver)}`}
                </p>
                <p className="font-semibold">
                  Phải trả: {formatVnd(p.payable)} → {bankName} {bankAccount} – {bankHolder}
                </p>
                {p.status === "paid" ? <p className="text-sm font-semibold text-brand-800">Đã chuyển · mã GD {p.txRef}</p> : <TxRefForm url={`/api/admin/payouts/${p.id}/paid`} label="Đã chuyển" />}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

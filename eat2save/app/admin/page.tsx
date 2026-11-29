import { adminStats } from "@/src/lib/data/payouts";
import { formatVnd } from "@/src/lib/rules/money";
import { STATUS_LABEL, type OrderStatus } from "@/src/lib/rules/order";
import { getDb } from "@/src/lib/server/context";
import { requirePageRole } from "@/src/lib/server/page";
import { Card, Page, Stat } from "@/src/components/ui";
import { SignOutButton } from "@/src/components/SignOutButton";
import { AdminNav } from "./AdminNav";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const actor = await requirePageRole("admin", "/admin");
  const s = await adminStats(getDb(), actor, Date.now());
  return (
    <Page title="Tổng quan">
      <AdminNav current="/admin" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <Stat label="GMV (đã giao + vắng)" value={formatVnd(s.gmv)} />
        <Stat label="Hoa hồng" value={formatVnd(s.commission)} />
        <Stat label="Chi khuyến mãi" value={formatVnd(s.promoCost)} />
        <Stat label="E2S ròng" value={formatVnd(s.e2sNet)} />
        <Stat label="Khách hoạt động 30 ngày" value={s.activeCustomers30d} />
        <Stat label="Quán chờ duyệt" value={s.stores.pending ?? 0} />
      </div>
      <Card className="mt-4">
        <h2 className="font-bold">Đơn theo trạng thái</h2>
        <ul className="mt-2 grid grid-cols-2 gap-1 text-sm">
          {Object.entries(STATUS_LABEL).map(([k, label]) => (
            <li key={k}>
              {label}: <b>{s.byStatus[k as OrderStatus] ?? 0}</b>
            </li>
          ))}
        </ul>
      </Card>
      <div className="mt-4">
        <SignOutButton />
      </div>
    </Page>
  );
}

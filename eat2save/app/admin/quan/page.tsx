import { adminListStores } from "@/src/lib/data/stores";
import { formatVnDate } from "@/src/lib/rules/time";
import { getDb } from "@/src/lib/server/context";
import { requirePageRole } from "@/src/lib/server/page";
import { Card, Empty, Page, STORE_TYPE_LABEL } from "@/src/components/ui";
import { AdminNav } from "../AdminNav";
import { StoreStatusButtons } from "../AdminActions";

export const dynamic = "force-dynamic";

const STATUS = { pending: "Chờ duyệt", active: "Đang hoạt động", suspended: "Đã khóa" } as const;

export default async function AdminStores() {
  const actor = await requirePageRole("admin", "/admin/quan");
  const rows = await adminListStores(getDb(), actor);
  rows.sort((a, b) => Number(b.store.status === "pending") - Number(a.store.status === "pending"));
  return (
    <Page title="Quán">
      <AdminNav current="/admin/quan" />
      {rows.length === 0 ? (
        <Empty>Chưa có quán nào.</Empty>
      ) : (
        <ul className="auto-grid" style={{ ["--min" as string]: "22rem" }}>
          {rows.map(({ store, ownerEmail, ownerName }) => (
            <li key={store.id}>
              <Card>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold">{store.name}</p>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-900">{STATUS[store.status]}</span>
                </div>
                <p className="text-sm text-gray-800">
                  {STORE_TYPE_LABEL[store.type]} · {store.address} · ☎ {store.phone}
                </p>
                <p className="text-sm text-gray-800">
                  Chủ: {ownerName} ({ownerEmail}) · đăng ký {formatVnDate(store.createdAt)} · số lần quán hủy đơn: {store.cancelCount}
                </p>
                <p className="text-sm text-gray-800">
                  STK: {store.bankName} {store.bankAccount} – {store.bankHolder} · {store.taxType === "household" ? "Hộ KD" : "Doanh nghiệp"}
                </p>
                <StoreStatusButtons storeId={store.id} status={store.status} />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

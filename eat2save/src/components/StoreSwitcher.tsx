// Chọn quán (GET form – chạy cả khi không có JS, dùng được bằng bàn phím).
import type { Store } from "../lib/data/stores";

const STATUS = { pending: "chờ duyệt", active: "đang hoạt động", suspended: "đã khóa" } as const;

export function StoreSwitcher({ stores, current, action }: { stores: Store[]; current: Store; action: string }) {
  return (
    <div className="mb-4">
      {stores.length > 1 ? (
        <form action={action} method="get" className="flex max-w-xl items-end gap-2">
          <div className="flex-1">
            <label htmlFor="store-sel" className="block text-sm font-semibold">
              Quán đang xem
            </label>
            <select id="store-sel" name="store" defaultValue={current.id} className="mt-1 min-h-11 w-full rounded-xl border border-gray-400 bg-white px-3">
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({STATUS[s.status]})
                </option>
              ))}
            </select>
          </div>
          <button className="min-h-11 rounded-xl border border-brand-700 bg-white px-4 font-semibold text-brand-800">Chuyển</button>
        </form>
      ) : (
        <p className="font-semibold text-gray-900">
          {current.name} <span className="text-sm font-normal text-gray-700">({STATUS[current.status]})</span>
        </p>
      )}
      {current.status === "pending" && (
        <p role="status" className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Quán đang chờ E2S duyệt. Bạn có thể chuẩn bị deal, nhưng khách chỉ thấy deal khi quán được duyệt.
        </p>
      )}
      {current.status === "suspended" && (
        <p role="alert" className="mt-2 rounded-xl bg-red-50 p-3 text-sm text-red-900">
          Quán đang bị khóa, deal không hiển thị cho khách. Liên hệ E2S để biết thêm.
        </p>
      )}
    </div>
  );
}

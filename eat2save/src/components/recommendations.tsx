// Dải deal gợi ý: "Gợi ý cho bạn" / "Đang được đặt nhiều" (trang chủ, BR-39) và "Có thể bạn thích" (trang deal, BR-40).
// Mỗi deal kèm đúng một lý do để khách hiểu vì sao được gợi ý. Điện thoại: vuốt ngang; từ sm: lưới.
import type { ReactNode } from "react";
import type { RecommendedDeal } from "../lib/data/discovery";
import { DealCard } from "./ui";

export function DealRecommendations({
  id,
  title,
  items,
  note,
  now,
  ratings,
  columns = 3,
}: {
  id: string;
  title: string;
  items: RecommendedDeal[];
  note?: ReactNode;
  now: number;
  ratings?: Map<string, { avg: number; count: number }>;
  columns?: 2 | 3;
}) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mb-6">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id={id} className="text-lg font-bold text-brand-900">
          {title}
        </h2>
        {note && <p className="text-sm text-gray-700">{note}</p>}
      </div>
      <ul className={`no-scrollbar relative -mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 ${columns === 3 ? "xl:grid-cols-3" : ""}`}>
        {items.map(({ deal, store, items: dealItems, reason }) => (
          <li key={deal.id} className="w-[85%] max-w-sm shrink-0 snap-start sm:w-auto sm:max-w-none">
            <DealCard deal={deal} store={store} items={dealItems} rating={ratings?.get(store.id)} badge={reason} now={now} />
          </li>
        ))}
      </ul>
    </section>
  );
}

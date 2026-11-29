import Link from "next/link";
import { listOpenDeals } from "@/src/lib/data/deals";
import { storeRatings } from "@/src/lib/data/support";
import { formatVnTime } from "@/src/lib/rules/time";
import { dealFilterSchema } from "@/src/lib/schemas";
import { getDb } from "@/src/lib/server/context";
import { Card, DealImage, Empty, Page, Price, STORE_TYPE_LABEL } from "@/src/components/ui";
import { DistanceSort } from "./DistanceSort";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;

const chip = (active: boolean) =>
  `inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${active ? "border-brand-700 bg-brand-700 text-white" : "border-gray-400 bg-white text-gray-900 hover:border-brand-700"}`;

export default async function Home({ searchParams }: { searchParams: SP }) {
  const raw = await searchParams;
  const parsed = dealFilterSchema.safeParse(Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "string" && v !== "")));
  const filter = parsed.success ? parsed.data : {};
  const now = Date.now();
  const db = getDb();
  const deals = await listOpenDeals(db, filter, now);
  const ratings = await storeRatings(db, [...new Set(deals.map((d) => d.store.id))]);

  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { ...filter, ...patch } as Record<string, string | undefined>;
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/?${s}` : "/";
  };

  return (
    <Page>
      <section className="mb-4 rounded-2xl bg-brand-800 p-5 text-white sm:p-7 lg:p-10">
        <h1 className="title-fluid font-extrabold">Cứu đồ ăn ngon, giá giảm 20–40%</h1>
        <p className="mt-1 max-w-2xl text-brand-50 lg:text-lg">Tiệm bánh, cà phê, quán cơm ở Hòa Lạc. Thấy rõ trong combo có gì, đặt online, tự đến lấy.</p>
      </section>

      <div className="lg:flex lg:items-start lg:gap-6">
      <div className="lg:w-80 lg:shrink-0">
      <form action="/" method="get" className="mb-3 flex gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Tìm deal hoặc quán
        </label>
        <input id="q" name="q" defaultValue={filter.q ?? ""} placeholder="Tìm món, tên quán…" className="min-h-11 min-w-0 flex-1 rounded-xl border border-gray-400 bg-white px-3" />
        {filter.type && <input type="hidden" name="type" value={filter.type} />}
        {filter.size && <input type="hidden" name="size" value={filter.size} />}
        <button className="min-h-11 shrink-0 rounded-xl bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800">Tìm</button>
      </form>

      <nav aria-label="Lọc theo loại quán" className="no-scrollbar -mx-3 mb-2 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <Link href={link({ type: undefined })} className={chip(!filter.type)} aria-current={!filter.type ? "page" : undefined}>
          Tất cả
        </Link>
        {(["bakery", "cafe", "rice"] as const).map((t) => (
          <Link key={t} href={link({ type: t })} className={chip(filter.type === t)} aria-current={filter.type === t ? "page" : undefined}>
            {STORE_TYPE_LABEL[t]}
          </Link>
        ))}
      </nav>
      <nav aria-label="Lọc theo size combo" className="no-scrollbar -mx-3 mb-2 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {(["S", "M", "L"] as const).map((s) => (
          <Link key={s} href={link({ size: filter.size === s ? undefined : s })} className={chip(filter.size === s)} aria-current={filter.size === s ? "page" : undefined}>
            Combo {s}
          </Link>
        ))}
      </nav>
      <form action="/" method="get" className="mb-3 flex flex-wrap items-end gap-2">
        {filter.type && <input type="hidden" name="type" value={filter.type} />}
        {filter.size && <input type="hidden" name="size" value={filter.size} />}
        <div>
          <label htmlFor="from" className="block text-sm font-semibold">
            Còn lấy được sau
          </label>
          <input id="from" type="time" name="from" defaultValue={filter.from ?? ""} className="min-h-11 rounded-xl border border-gray-400 bg-white px-3" />
        </div>
        <button className="min-h-11 rounded-xl border border-brand-700 bg-white px-4 font-semibold text-brand-800">Lọc giờ</button>
      </form>
      </div>
      <div className="min-w-0 flex-1">

      {deals.length === 0 ? (
        <Empty>Hiện chưa có deal nào phù hợp. Quay lại vào cuối buổi chiều nhé!</Empty>
      ) : (
        <DistanceSort stores={deals.map((d) => ({ id: d.deal.id, lat: d.store.lat, lng: d.store.lng }))}>
          {deals.map(({ deal, store, items }) => {
            const r = ratings.get(store.id);
            const alt = `${deal.title} – ${store.name}${items.length ? ": " + items.map((i) => `${i.quantity} ${i.name}`).join(", ") : ""}`;
            return (
              <li key={deal.id} data-deal-id={deal.id}>
                <Card className="h-full">
                  <Link href={`/deal/${deal.id}`} className="block rounded-xl">
                    <DealImage imageKey={deal.imageKey} alt={alt} type={store.type} />
                    <h2 className="mt-3 text-lg font-bold text-gray-900">{deal.title}</h2>
                  </Link>
                  <p className="text-sm text-gray-700">
                    {store.name} · {STORE_TYPE_LABEL[store.type]}
                    {r ? ` · ★ ${r.avg} (${r.count})` : ""}
                    <span data-distance className="ml-1" />
                  </p>
                  {items.length > 0 && <p className="mt-1 text-sm text-gray-800">Gồm: {items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</p>}
                  <div className="mt-2 flex items-center justify-between">
                    <Price price={deal.price} original={deal.originalPrice} />
                  </div>
                  <p className="mt-1 text-sm text-gray-800">
                    Lấy {formatVnTime(deal.pickupStart)}–{formatVnTime(deal.pickupEnd)} · còn <b>{deal.qtyRemaining}</b> suất
                  </p>
                </Card>
              </li>
            );
          })}
        </DistanceSort>
      )}
      </div>
      </div>
    </Page>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { listOpenDeals } from "@/src/lib/data/deals";
import { getPublicStore } from "@/src/lib/data/stores";
import { storeRatings, storeReviews } from "@/src/lib/data/support";
import { formatVnDate, formatVnTime } from "@/src/lib/rules/time";
import { getDb } from "@/src/lib/server/context";
import { Card, DealImage, Empty, Page, Price, STORE_TYPE_LABEL } from "@/src/components/ui";

export const dynamic = "force-dynamic";

export default async function StorePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const store = await getPublicStore(db, id).catch(() => null);
  if (!store) notFound();
  const [deals, ratings, reviews] = await Promise.all([listOpenDeals(db, { storeId: store.id }, Date.now()), storeRatings(db, [store.id]), storeReviews(db, store.id)]);
  const r = ratings.get(store.id);
  return (
    <Page back={{ href: "/", label: "Tất cả deal" }}>
      <div className="sm:flex sm:items-start sm:gap-6">
      <div className="sm:w-64 sm:shrink-0 lg:w-80">
        <DealImage imageKey={store.imageKey} alt={`Ảnh quán ${store.name}`} type={store.type} />
      </div>
      <div className="min-w-0">
      <h1 className="title-fluid mt-4 font-bold text-brand-900 sm:mt-0">{store.name}</h1>
      <p className="text-gray-700">
        {STORE_TYPE_LABEL[store.type]} · {store.address}
      </p>
      <p className="mt-1 font-semibold">{r ? `★ ${r.avg} / 5 (${r.count} đánh giá)` : "Chưa có đánh giá"}</p>
      {store.description && <p className="mt-2 text-gray-900">{store.description}</p>}
      <a className="mt-2 inline-block font-semibold text-brand-800 underline" href={`https://www.google.com/maps/search/?api=1&query=${store.lat},${store.lng}`} target="_blank" rel="noreferrer">
        Chỉ đường (Google Maps)
      </a>
      </div>
      </div>

      <h2 className="mb-2 mt-6 text-xl font-bold">Deal đang mở</h2>
      {deals.length === 0 ? (
        <Empty>Quán chưa có deal đang mở.</Empty>
      ) : (
        <ul className="auto-grid">
          {deals.map(({ deal }) => (
            <li key={deal.id}>
              <Card>
                <Link href={`/deal/${deal.id}`} className="font-bold text-gray-900 underline-offset-2 hover:underline">
                  {deal.title}
                </Link>
                <div className="mt-1">
                  <Price price={deal.price} original={deal.originalPrice} />
                </div>
                <p className="text-sm text-gray-800">
                  Lấy {formatVnTime(deal.pickupStart)}–{formatVnTime(deal.pickupEnd)} · còn {deal.qtyRemaining} suất
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-2 mt-6 text-xl font-bold">Đánh giá</h2>
      {reviews.length === 0 ? (
        <Empty>Chưa có đánh giá.</Empty>
      ) : (
        <ul className="auto-grid" style={{ ["--min" as string]: "18rem" }}>
          {reviews.map((rv, i) => (
            <li key={i}>
              <Card>
                <p className="font-semibold" aria-label={`${rv.rating} trên 5 sao`}>
                  {"★".repeat(rv.rating)}
                  {"☆".repeat(5 - rv.rating)} <span className="text-sm font-normal text-gray-700">{rv.name} · {formatVnDate(rv.createdAt)}</span>
                </p>
                {rv.comment && <p className="mt-1 text-gray-900">{rv.comment}</p>}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

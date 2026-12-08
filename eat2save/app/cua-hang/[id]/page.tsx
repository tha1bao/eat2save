import { notFound } from "next/navigation";
import { listOpenDeals } from "@/src/lib/data/deals";
import { personalizationAllowed } from "@/src/lib/data/discovery";
import { getPublicStore } from "@/src/lib/data/stores";
import { storeRatings, storeReviews } from "@/src/lib/data/support";
import { formatVnDate } from "@/src/lib/rules/time";
import { getDb } from "@/src/lib/server/context";
import { pageActor } from "@/src/lib/server/page";
import { Card, DealCard, DealImage, Empty, IconLink, Page, STORE_TYPE_LABEL, Stars, directionsUrl } from "@/src/components/ui";
import { ViewTracker } from "@/src/components/ViewTracker";

export const dynamic = "force-dynamic";

export default async function StorePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const store = await getPublicStore(db, id).catch(() => null);
  if (!store) notFound();
  const now = Date.now();
  const [deals, ratings, reviews, track] = await Promise.all([
    listOpenDeals(db, { storeId: store.id }, now),
    storeRatings(db, [store.id]),
    storeReviews(db, store.id),
    pageActor()
      .catch(() => null)
      .then((actor) => personalizationAllowed(db, actor)), // BR-38
  ]);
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
          <div className="mt-3 flex flex-wrap gap-2">
            <IconLink href={directionsUrl(store.lat, store.lng)} icon="directions" external>
              Chỉ đường
            </IconLink>
            <IconLink href={`/ban-do?focus=${store.id}`} icon="map">
              Xem trên bản đồ
            </IconLink>
          </div>
        </div>
      </div>

      <h2 className="mb-2 mt-6 text-xl font-bold">Deal đang mở ({deals.length})</h2>
      {deals.length === 0 ? (
        <Empty>Quán chưa có deal đang mở. Quay lại vào cuối ngày nhé!</Empty>
      ) : (
        <ul className="auto-grid" style={{ ["--min" as string]: "19rem" }}>
          {deals.map((d) => (
            <li key={d.deal.id}>
              <DealCard {...d} now={now} showStore={false} />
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
                <p className="font-semibold">
                  <Stars rating={rv.rating} />{" "}
                  <span className="text-sm font-normal text-gray-700">
                    {rv.name} · {formatVnDate(rv.createdAt)}
                  </span>
                </p>
                {rv.comment && <p className="mt-1 text-gray-900">{rv.comment}</p>}
              </Card>
            </li>
          ))}
        </ul>
      )}
      {track && <ViewTracker kind="store" id={store.id} />}
    </Page>
  );
}

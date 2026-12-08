import Link from "next/link";
import { listOpenDeals } from "@/src/lib/data/deals";
import { activeStoreRatings, recommendDeals } from "@/src/lib/data/discovery";
import { listUpcomingPickups } from "@/src/lib/data/orders";
import { showHomeRecommendations } from "@/src/lib/rules/recommend";
import { upcomingHourMarks } from "@/src/lib/rules/time";
import { dealFilterSchema } from "@/src/lib/schemas";
import { getDb } from "@/src/lib/server/context";
import { pageActor } from "@/src/lib/server/page";
import { Icon } from "@/src/components/icons";
import { DealRecommendations } from "@/src/components/recommendations";
import { UpcomingPickups } from "@/src/components/UpcomingPickups";
import { DealCard, Empty, Page, STORE_TYPE_ICON, STORE_TYPE_LABEL, chipClass as chip } from "@/src/components/ui";
import { DistanceSort } from "./DistanceSort";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function Home({ searchParams }: { searchParams: SP }) {
  const raw = await searchParams;
  const parsed = dealFilterSchema.safeParse(Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "string" && v !== "")));
  const filter = parsed.success ? parsed.data : {};
  const now = Date.now();
  const db = getDb();
  // Ba truy vấn độc lập chạy song song; điểm đánh giá lấy một lần cho mọi quán active (không IN dài).
  const [deals, ratings, actor] = await Promise.all([listOpenDeals(db, filter, now), activeStoreRatings(db), pageActor().catch(() => null)]);
  const filtering = Boolean(filter.q || filter.type || filter.size || filter.from);
  // BR-39: gợi ý chỉ hiện khi không lọc và có ≥ 4 deal đang mở. "Đơn sắp lấy" (cần actor) lấy song song.
  const [recs, pickups] = await Promise.all([
    showHomeRecommendations(deals.length, filtering) ? recommendDeals(db, actor, deals, ratings, now) : null,
    listUpcomingPickups(db, actor, now),
  ]);

  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { ...filter, ...patch } as Record<string, string | undefined>;
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/?${s}` : "/";
  };
  // Mốc giờ lọc nhanh; giờ khách tự chọn (không trùng mốc) vẫn hiện thành chip đang chọn để bỏ được.
  const marks = upcomingHourMarks(now);
  if (filter.from && !marks.includes(filter.from)) marks.unshift(filter.from);
  const active = [
    filter.type && STORE_TYPE_LABEL[filter.type],
    filter.size && `Combo ${filter.size}`,
    filter.from && `lấy sau ${filter.from}`,
    filter.q && `“${filter.q}”`,
  ].filter(Boolean);

  return (
    <Page>
      <div className="mb-3">
        <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl">Deal hôm nay ở Hòa Lạc</h1>
        <p className="text-sm text-gray-700 sm:text-base">Đồ ăn còn ngon dư cuối ngày, giảm 20–40%. Thấy rõ trong combo có gì.</p>
      </div>

      <UpcomingPickups orders={pickups} now={now} />

      <form action="/" method="get" role="search" className="relative mb-3">
        <label htmlFor="q" className="sr-only">
          Tìm deal hoặc quán
        </label>
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-700">
          <Icon name="search" className="size-5" />
        </span>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={filter.q ?? ""}
          placeholder="Tìm món, tên quán…"
          className="min-h-12 w-full rounded-full border border-gray-400 bg-white pl-11 pr-20 shadow-sm"
        />
        {filter.type && <input type="hidden" name="type" value={filter.type} />}
        {filter.size && <input type="hidden" name="size" value={filter.size} />}
        {filter.from && <input type="hidden" name="from" value={filter.from} />}
        <button className="absolute inset-y-1 right-1 rounded-full bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800">Tìm</button>
      </form>

      {/* Một dải chip duy nhất (vuốt ngang trên điện thoại) thay cho 3 hàng lọc rời.
          Điện thoại: dải bám ngay dưới thanh đầu trang khi cuộn (như thanh danh mục của Grab), đổi lọc không phải cuộn
          ngược lên; top = chiều cao thanh đầu trang (py-2 + nút 2.75rem) + vùng an toàn. Từ sm chip xuống nhiều dòng nên không bám.
          Phải là phần tử định vị (`relative`; điện thoại là `sticky`, cũng định vị): nhãn sr-only của ô giờ là position:absolute;
          không có nó, nhãn nằm ngoài vùng cuộn, nới trang rộng ~870px trên điện thoại và đẩy thanh menu dưới ra khỏi màn hình.
          `data-sticky-filters`: globals.css chừa scroll-padding để phần tử được focus không khuất dưới dải này (L-20). */}
      <div
        role="group"
        aria-label="Lọc deal"
        data-sticky-filters
        className="no-scrollbar relative -mx-3 mb-2 flex items-center gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 max-sm:sticky max-sm:top-[calc(3.75rem_+_env(safe-area-inset-top))] max-sm:z-20 max-sm:bg-[#f7fbf7] max-sm:py-2"
      >
        <Link href={link({ type: undefined })} className={chip(!filter.type)} aria-current={!filter.type ? "page" : undefined}>
          Tất cả
        </Link>
        {(["bakery", "cafe", "rice"] as const).map((t) => (
          <Link key={t} href={link({ type: filter.type === t ? undefined : t })} className={chip(filter.type === t)} aria-current={filter.type === t ? "page" : undefined}>
            <span aria-hidden="true" className="mr-1">
              {STORE_TYPE_ICON[t]}
            </span>
            {STORE_TYPE_LABEL[t]}
          </Link>
        ))}
        <span aria-hidden="true" className="h-6 w-px shrink-0 bg-gray-300" />
        {(["S", "M", "L"] as const).map((s) => (
          <Link key={s} href={link({ size: filter.size === s ? undefined : s })} className={chip(filter.size === s)} aria-current={filter.size === s ? "page" : undefined}>
            Combo {s}
          </Link>
        ))}
        {marks.length > 0 && <span aria-hidden="true" className="h-6 w-px shrink-0 bg-gray-300" />}
        {marks.map((m) => (
          <Link key={m} href={link({ from: filter.from === m ? undefined : m })} className={chip(filter.from === m)} aria-current={filter.from === m ? "page" : undefined}>
            <Icon name="clock" className="mr-1 size-4" />
            Lấy sau {m}
          </Link>
        ))}
        <form action="/" method="get" className="flex shrink-0 items-center gap-1">
          {filter.q && <input type="hidden" name="q" value={filter.q} />}
          {filter.type && <input type="hidden" name="type" value={filter.type} />}
          {filter.size && <input type="hidden" name="size" value={filter.size} />}
          <label htmlFor="from" className="sr-only">
            Chọn giờ khác: còn lấy được sau
          </label>
          <input id="from" type="time" name="from" defaultValue={filter.from ?? ""} className="min-h-11 rounded-full border border-gray-400 bg-white px-3" />
          <button className="min-h-11 shrink-0 rounded-full border border-brand-700 bg-white px-3 text-sm font-semibold text-brand-800 hover:bg-brand-50">Lọc giờ</button>
        </form>
      </div>
      {active.length > 0 && (
        <p className="mb-3 text-sm text-gray-800">
          Đang lọc: {active.join(" · ")} ·{" "}
          <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-brand-800 underline">
            Xóa bộ lọc
          </Link>
        </p>
      )}

      {recs && (
        <DealRecommendations
          id="goi-y"
          title={recs.mode === "personal" ? "Gợi ý cho bạn" : "Đang được đặt nhiều"}
          items={recs.items}
          ratings={ratings}
          now={now}
          note={
            recs.mode === "personal" ? (
              <>
                Dựa trên lượt xem và đơn của bạn ·{" "}
                <Link href="/tai-khoan#goi-y" className="font-semibold text-brand-800 underline">
                  Tắt gợi ý
                </Link>
              </>
            ) : undefined
          }
        />
      )}

      {deals.length === 0 ? (
        <Empty>
          {filtering ? (
            <>
              Không có deal phù hợp bộ lọc.{" "}
              <Link href="/" className="font-semibold text-brand-800 underline">
                Xem tất cả deal
              </Link>
            </>
          ) : (
            "Hiện chưa có deal nào. Quay lại vào cuối buổi chiều nhé!"
          )}
        </Empty>
      ) : (
        <DistanceSort heading={`${recs && recs.items.length > 0 ? "Tất cả deal" : "Deal đang mở"} (${deals.length})`} stores={deals.map((d) => ({ id: d.deal.id, lat: d.store.lat, lng: d.store.lng }))}>
          {deals.map((d) => (
            <li key={d.deal.id} data-deal-id={d.deal.id}>
              <DealCard {...d} rating={ratings.get(d.store.id)} now={now} />
            </li>
          ))}
        </DistanceSort>
      )}
    </Page>
  );
}

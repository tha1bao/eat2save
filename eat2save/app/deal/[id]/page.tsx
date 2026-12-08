import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicDeal } from "@/src/lib/data/deals";
import { personalizationAllowed, similarTo } from "@/src/lib/data/discovery";
import { orderFormContext } from "@/src/lib/data/orders";
import { getSettings } from "@/src/lib/data/settings";
import { storeRatings } from "@/src/lib/data/support";
import { isDealOrderable, orderCutoff, pickupPhase } from "@/src/lib/rules/deal";
import { formatVnd } from "@/src/lib/rules/money";
import { formatVnTime } from "@/src/lib/rules/time";
import { getDb } from "@/src/lib/server/context";
import { pageActor } from "@/src/lib/server/page";
import { Icon } from "@/src/components/icons";
import { DealRecommendations } from "@/src/components/recommendations";
import { ActionBar, Card, DealImage, FEW_LEFT, LinkButton, Page, Price, STORE_TYPE_LABEL, directionsUrl } from "@/src/components/ui";
import { ViewTracker } from "@/src/components/ViewTracker";
import { OrderForm } from "./OrderForm";

export const dynamic = "force-dynamic";

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const data = await getPublicDeal(db, id).catch(() => null);
  if (!data) notFound();
  const { deal, store, items } = data;
  const now = Date.now();
  const [actor, settings] = await Promise.all([pageActor(), getSettings(db)]);
  const orderable = isDealOrderable(deal, now);
  const [{ balance, voucher }, similar, track, ratings] = await Promise.all([
    orderFormContext(db, actor, settings),
    similarTo(db, actor, data, now), // BR-40
    personalizationAllowed(db, actor), // BR-38: chỉ ghi lượt xem khi khách đang bật gợi ý
    storeRatings(db, [store.id]),
  ]);
  const rating = ratings.get(store.id);
  const phase = pickupPhase(now, deal.pickupStart, deal.pickupEnd);
  const few = deal.qtyRemaining > 0 && deal.qtyRemaining <= FEW_LEFT;
  const alt = `${deal.title} – ${store.name}${items.length ? ": " + items.map((i) => `${i.quantity} ${i.name}`).join(", ") : ""}`;

  return (
    <Page width="default" back={{ href: "/", label: "Tất cả deal" }}>
      <div className="md:grid md:grid-cols-2 md:gap-6 lg:gap-8">
        <div className="md:sticky md:top-24 md:self-start">
          <DealImage imageKey={deal.imageKey} alt={alt} type={store.type} />
        </div>
        <div className="min-w-0">
          <h1 className="title-fluid mt-4 font-bold text-brand-900 md:mt-0">{deal.title}</h1>
          <p className="text-gray-700">
            <Link href={`/cua-hang/${store.id}`} className="font-semibold text-brand-800 underline">
              {store.name}
            </Link>{" "}
            · {STORE_TYPE_LABEL[store.type]}
            {rating ? ` · ★ ${rating.avg} (${rating.count} đánh giá)` : ""}
          </p>
          <div className="mt-3">
            <Price size="lg" price={deal.price} original={deal.originalPrice} />
          </div>

          {/* Thông tin quyết định đặt, đọc lướt được: giờ lấy, hạn đặt, số suất, chỗ lấy */}
          <ul className="mt-3 space-y-2 text-gray-900">
            <li className="flex items-start gap-2">
              <Icon name="clock" className="mt-0.5 size-5 text-brand-800" />
              <span>
                {phase === "open" ? (
                  <>
                    <b className="text-brand-800">Đang trong giờ lấy</b> · đến {formatVnTime(deal.pickupEnd)} hôm nay
                  </>
                ) : (
                  <>
                    <b>
                      Lấy hàng {formatVnTime(deal.pickupStart)}–{formatVnTime(deal.pickupEnd)}
                    </b>{" "}
                    hôm nay
                  </>
                )}
                {orderable && <span className="block text-sm text-gray-700">Nhận đặt đến {formatVnTime(orderCutoff(deal.pickupEnd))}</span>}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Icon name="box" className="mt-0.5 size-5 text-brand-800" />
              <span className={few ? "font-semibold text-red-800" : ""}>
                {deal.qtyRemaining > 0 ? `Còn ${deal.qtyRemaining}/${deal.qtyTotal} suất` : "Đã hết suất"}
                {few ? " – sắp hết" : ""}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Icon name="pin" className="mt-0.5 size-5 text-brand-800" />
              <span>
                {store.address} ·{" "}
                <a href={directionsUrl(store.lat, store.lng)} target="_blank" rel="noreferrer" className="font-semibold text-brand-800 underline">
                  Chỉ đường<span className="sr-only"> (mở trang mới)</span>
                </a>
              </span>
            </li>
          </ul>

          <Card className="mt-4">
            <h2 className="font-bold">Trong {deal.kind === "combo" ? `combo ${deal.size}` : "deal"} có gì</h2>
            {items.length > 0 ? (
              <ul className="mt-2 list-inside list-disc text-gray-900">
                {items.map((i) => (
                  <li key={i.id}>
                    {i.quantity} × {i.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-gray-900">{deal.title}</p>
            )}
            {deal.allergyNote && (
              <p className="mt-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
                <b>Dị ứng / thành phần:</b> {deal.allergyNote}
              </p>
            )}
          </Card>

          <Card className="mt-4">
            {!orderable ? (
              <>
                <p className="font-semibold text-gray-800">Deal đã hết suất hoặc đã ngừng nhận đơn.</p>
                <ActionBar>
                  <LinkButton href="/" variant="secondary" className="flex-1 md:flex-none">
                    Xem deal khác đang mở
                  </LinkButton>
                </ActionBar>
              </>
            ) : !actor ? (
              <>
                <p className="text-gray-800">
                  Đăng nhập để đặt deal này.
                  {settings.firstOrderVoucher > 0 && ` Đơn đầu tiên được giảm thêm ${formatVnd(settings.firstOrderVoucher)}.`}
                </p>
                <ActionBar>
                  <div className="min-w-0 md:hidden" aria-hidden="true">
                    <p className="text-xs text-gray-700">Giá deal</p>
                    <p className="text-lg font-extrabold leading-tight text-brand-900">{formatVnd(deal.price)}</p>
                  </div>
                  <LinkButton href={`/dang-nhap?next=/deal/${deal.id}`} className="flex-1 md:flex-none">
                    Đăng nhập để đặt
                  </LinkButton>
                </ActionBar>
              </>
            ) : actor.role !== "customer" ? (
              <p className="text-gray-800">Tài khoản quán/admin không đặt đơn được. Hãy dùng tài khoản khách.</p>
            ) : !actor.emailVerified ? (
              <p className="text-gray-800">Vui lòng xác minh email trước khi đặt đơn (kiểm tra hộp thư của bạn).</p>
            ) : (
              <OrderForm
                dealId={deal.id}
                price={deal.price}
                maxQty={Math.min(3, deal.qtyRemaining)}
                voucher={voucher}
                balance={balance}
                pointsBlock={settings.pointsBlock}
                pointsBlockValue={settings.pointsBlockValue}
                pointsMaxBps={settings.pointsMaxBps}
              />
            )}
          </Card>
        </div>
      </div>

      <div className="mt-8">
        <DealRecommendations id="co-the-ban-thich" title="Có thể bạn thích" items={similar} now={now} columns={2} />
      </div>
      {track && <ViewTracker kind="deal" id={deal.id} />}
    </Page>
  );
}

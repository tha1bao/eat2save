import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicDeal } from "@/src/lib/data/deals";
import { orderFormContext } from "@/src/lib/data/orders";
import { getSettings } from "@/src/lib/data/settings";
import { isDealOrderable } from "@/src/lib/rules/deal";
import { formatVnTime } from "@/src/lib/rules/time";
import { getDb } from "@/src/lib/server/context";
import { pageActor } from "@/src/lib/server/page";
import { Card, DealImage, Page, Price, STORE_TYPE_LABEL } from "@/src/components/ui";
import { OrderForm } from "./OrderForm";

export const dynamic = "force-dynamic";

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const data = await getPublicDeal(db, id).catch(() => null);
  if (!data) notFound();
  const { deal, store, items } = data;
  const now = Date.now();
  const actor = await pageActor();
  const settings = await getSettings(db);
  const orderable = isDealOrderable(deal, now);
  const { balance, voucher } = await orderFormContext(db, actor, settings);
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
        · {STORE_TYPE_LABEL[store.type]} · {store.address}
      </p>
      <div className="mt-3">
        <Price price={deal.price} original={deal.originalPrice} />
      </div>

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
        <p className="mt-3 text-sm text-gray-800">
          Giờ lấy hàng: <b>{formatVnTime(deal.pickupStart)}–{formatVnTime(deal.pickupEnd)}</b> hôm nay · còn <b>{deal.qtyRemaining}</b>/{deal.qtyTotal} suất
        </p>
      </Card>

      <Card className="mt-4">
        {!orderable ? (
          <p className="font-semibold text-gray-800">Deal đã hết suất hoặc đã ngừng nhận đơn.</p>
        ) : !actor ? (
          <p>
            <Link href={`/dang-nhap?next=/deal/${deal.id}`} className="font-semibold text-brand-800 underline">
              Đăng nhập
            </Link>{" "}
            để đặt deal này.
          </p>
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
    </Page>
  );
}

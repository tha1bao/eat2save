// Trang chủ – "Đơn sắp lấy": như thẻ "đơn đang giao" của Grab, khách mở app là thấy ngay đơn cần đi lấy
// (giờ lấy, mã lấy hàng, chỉ đường) mà không phải vào "Đơn của tôi" tìm.
import Link from "next/link";
import type { OrderView } from "../lib/data/orders";
import { pickupPhase } from "../lib/rules/deal";
import { PICKUP_GRACE } from "../lib/rules/pickup";
import { formatVnTime } from "../lib/rules/time";
import { Icon } from "./icons";
import { IconLink, LinkButton, directionsUrl } from "./ui";

/** Dòng giờ lấy theo lúc này; quá giờ kết thúc nhưng còn trong 30 phút (BR-18) ⇒ nhắc mốc cuối, tô đỏ. */
function pickupStatus(now: number, start: number, end: number): { text: string; late: boolean } {
  const phase = pickupPhase(now, start, end);
  if (phase === "upcoming") return { text: `Lấy ${formatVnTime(start)}–${formatVnTime(end)}`, late: false };
  if (phase === "open") return { text: `Đang trong giờ lấy, đến ${formatVnTime(end)}`, late: false };
  return { text: `Đã quá giờ lấy – còn lấy được đến ${formatVnTime(end + PICKUP_GRACE)}`, late: true };
}

export function UpcomingPickups({ orders, now }: { orders: OrderView[]; now: number }) {
  if (orders.length === 0) return null;
  return (
    <section aria-labelledby="don-sap-lay" className="mb-4">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="don-sap-lay" className="text-lg font-bold text-brand-900">
          Đơn sắp lấy
        </h2>
        <Link href="/don-hang" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-800 underline">
          Tất cả đơn
        </Link>
      </div>
      <ul className="auto-grid" style={{ ["--min" as string]: "18rem" }}>
        {orders.map(({ order, deal, store }) => {
          const s = pickupStatus(now, deal.pickupStart, deal.pickupEnd);
          return (
            <li key={order.id} className="min-w-0 rounded-2xl border border-brand-600 bg-brand-50 p-3.5 sm:p-4">
              <p className="font-bold text-gray-900">
                {order.qty} × {deal.title}
              </p>
              <p className="text-sm text-gray-700">
                {store.name} · {store.address}
              </p>
              <p className={`mt-1 flex items-start gap-1.5 text-sm font-semibold ${s.late ? "text-red-800" : "text-brand-800"}`}>
                <Icon name="clock" className="mt-0.5 size-4" />
                {s.text}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <LinkButton href={`/don-hang/${order.id}`}>
                  Xem mã lấy hàng<span className="sr-only">: {deal.title}</span>
                </LinkButton>
                <IconLink href={directionsUrl(store.lat, store.lng)} icon="directions" external>
                  Chỉ đường<span className="sr-only"> tới {store.name}</span>
                </IconLink>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

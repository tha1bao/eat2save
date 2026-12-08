// Thành phần giao diện dùng chung (server-safe).
import Link from "next/link";
import type { ReactNode } from "react";
import { isClosingSoon, orderCutoff, pickupPhase } from "../lib/rules/deal";
import { formatVnd } from "../lib/rules/money";
import { STATUS_LABEL, type OrderStatus } from "../lib/rules/order";
import { formatVnTime } from "../lib/rules/time";
import { Icon } from "./icons";

export const STORE_TYPE_LABEL = { bakery: "Tiệm bánh", cafe: "Cà phê", rice: "Quán cơm" } as const;
export const STORE_TYPE_ICON = { bakery: "🥐", cafe: "☕", rice: "🍚" } as const;

const WIDTH = { narrow: "max-w-md", form: "max-w-2xl", default: "max-w-4xl", wide: "max-w-6xl" } as const;

/** Chip lọc (trang chủ, bản đồ): cao ≥ 44px, chip đang chọn nền xanh chữ trắng. */
export const chipClass = (active: boolean) =>
  `inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${active ? "border-brand-700 bg-brand-700 text-white" : "border-gray-400 bg-white text-gray-900 hover:border-brand-700"}`;

/**
 * Khung trang co giãn: narrow cho form (đăng nhập…), default cho trang chi tiết, wide cho danh sách.
 * pb-28 chừa chỗ cho thanh menu dưới trên điện thoại; từ md trở lên menu nằm trên đầu trang.
 */
export function Page({ title, children, back, width = "wide" }: { title?: string; children: ReactNode; back?: { href: string; label: string }; width?: keyof typeof WIDTH }) {
  return (
    <main id="noi-dung" className={`safe-x mx-auto w-full ${WIDTH[width]} pb-28 pt-4 sm:px-4 md:pb-10 md:pt-6 lg:px-6`}>
      {back && (
        <Link href={back.href} className="mb-2 inline-block text-sm font-medium text-brand-800 underline-offset-2 hover:underline">
          ← {back.label}
        </Link>
      )}
      {title && <h1 className="title-fluid mb-4 font-bold text-brand-900">{title}</h1>}
      {children}
    </main>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`min-w-0 rounded-2xl border border-green-100 bg-white p-3.5 shadow-sm sm:p-4 lg:p-5 ${className}`}>{children}</section>;
}

export function Price({ price, original, size = "md" }: { price: number; original?: number; size?: "sm" | "md" | "lg" }) {
  const pct = original ? Math.round((1 - price / original) * 100) : 0;
  const main = { sm: "text-lg", md: "text-xl", lg: "text-2xl" }[size];
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={`${main} font-extrabold text-brand-800`}>{formatVnd(price)}</span>
      {original ? (
        <>
          <s className="text-sm text-gray-600" aria-label={`Giá gốc ${formatVnd(original)}`}>
            {formatVnd(original)}
          </s>
          <span className="rounded-full bg-red-700 px-2 py-0.5 text-xs font-bold text-white">−{pct}%</span>
        </>
      ) : null}
    </span>
  );
}

const STATUS_STYLE: Record<OrderStatus, string> = {
  pending_payment: "bg-amber-100 text-amber-900",
  paid: "bg-blue-100 text-blue-900",
  completed: "bg-green-100 text-green-900",
  no_show: "bg-gray-200 text-gray-900",
  expired: "bg-gray-200 text-gray-900",
  refund_pending: "bg-purple-100 text-purple-900",
  refunded: "bg-purple-100 text-purple-900",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function LinkButton({ href, children, variant = "primary", className = "" }: { href: string; children: ReactNode; variant?: "primary" | "secondary"; className?: string }) {
  const cls =
    variant === "primary"
      ? "bg-brand-700 text-white hover:bg-brand-800"
      : "border border-brand-700 bg-white text-brand-800 hover:bg-brand-50";
  return (
    <Link href={href} className={`inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 text-center font-semibold ${cls} ${className}`}>
      {children}
    </Link>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-green-300 bg-white p-6 text-center text-gray-700">{children}</p>;
}

/** Ảnh deal/quán từ R2; không có ảnh ⇒ ô biểu tượng (ảnh trang trí alt=""). */
export function DealImage({ imageKey, alt, type, className = "" }: { imageKey: string | null; alt: string; type: keyof typeof STORE_TYPE_ICON; className?: string }) {
  if (imageKey) return <img src={`/img/${imageKey}`} alt={alt} className={`aspect-video w-full rounded-xl object-cover sm:aspect-[4/3] ${className}`} loading="lazy" decoding="async" />;
  // Không có ảnh: trên điện thoại chỉ là dải thấp (3:1) để thông tin deal lên ngay màn hình đầu.
  return (
    <div className={`flex aspect-[3/1] w-full items-center justify-center rounded-xl bg-brand-100 text-5xl sm:aspect-[4/3] ${className}`} aria-hidden="true">
      {STORE_TYPE_ICON[type]}
    </div>
  );
}

/** Ảnh vuông nhỏ cho thẻ deal dạng hàng ngang. */
export function DealThumb({ imageKey, alt, type }: { imageKey: string | null; alt: string; type: keyof typeof STORE_TYPE_ICON }) {
  const cls = "size-24 shrink-0 rounded-xl sm:size-28";
  if (imageKey) return <img src={`/img/${imageKey}`} alt={alt} className={`${cls} object-cover`} loading="lazy" decoding="async" />;
  return (
    <div className={`${cls} flex items-center justify-center bg-brand-100 text-4xl`} aria-hidden="true">
      {STORE_TYPE_ICON[type]}
    </div>
  );
}

export type DealCardData = {
  deal: { id: string; title: string; price: number; originalPrice: number; pickupStart: number; pickupEnd: number; qtyRemaining: number; imageKey: string | null };
  store: { name: string; type: keyof typeof STORE_TYPE_ICON };
  items?: { name: string; quantity: number }[];
};

/** Còn từ chừng này suất trở xuống thì tô đỏ "còn N suất" cho khách biết sắp hết. */
export const FEW_LEFT = 3;

/**
 * Thẻ deal dạng hàng ngang kiểu Grab: ảnh nhỏ bên trái, thông tin quyết định bên phải
 * (giá + % giảm, quán, đánh giá, khoảng cách, giờ lấy, số suất). Cả thẻ bấm được (link kéo giãn),
 * nhưng chỉ có một link để bàn phím/trình đọc màn hình không gặp link trùng.
 */
export function DealCard({
  deal,
  store,
  items = [],
  rating,
  badge,
  now,
  showStore = true,
  headingLevel = 3,
}: DealCardData & { rating?: { avg: number; count: number }; badge?: string; now: number; showStore?: boolean; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  const alt = `${deal.title} – ${store.name}${items.length ? ": " + items.map((i) => `${i.quantity} ${i.name}`).join(", ") : ""}`;
  const open = pickupPhase(now, deal.pickupStart, deal.pickupEnd) === "open";
  const few = deal.qtyRemaining <= FEW_LEFT;
  const closing = isClosingSoon(deal.pickupEnd, now);
  return (
    <article className="relative flex h-full gap-3 rounded-2xl border border-green-100 bg-white p-3 shadow-sm transition-colors hover:border-brand-600 has-[a:focus-visible]:outline has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-blue-700">
      <DealThumb imageKey={deal.imageKey} alt={alt} type={store.type} />
      <div className="flex min-w-0 flex-1 flex-col">
        {badge && (
          <p className="mb-1">
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">{badge}</span>
          </p>
        )}
        <H className="line-clamp-2 font-bold leading-snug text-gray-900">
          <Link href={`/deal/${deal.id}`} className="after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none">
            {deal.title}
          </Link>
        </H>
        {showStore && (
          <p className="text-sm text-gray-700">
            {store.name}
            {rating ? ` · ★ ${rating.avg}` : ""}
            <span data-distance className="ml-1" />
          </p>
        )}
        {items.length > 0 && <p className="line-clamp-1 text-sm text-gray-800">Gồm: {items.map((i) => `${i.quantity} ${i.name}`).join(", ")}</p>}
        <div className="mt-auto pt-1">
          <Price size="sm" price={deal.price} original={deal.originalPrice} />
        </div>
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-gray-800">
          <span className={open ? "font-semibold text-brand-800" : ""}>
            {open ? "Đang lấy" : "Lấy"} {formatVnTime(deal.pickupStart)}–{formatVnTime(deal.pickupEnd)}
          </span>
          <span aria-hidden="true">·</span>
          <span className={few ? "font-semibold text-red-800" : ""}>còn {deal.qtyRemaining} suất</span>
          {/* BR-09: còn ≤ 2 giờ tới giờ ngừng nhận đơn ⇒ báo hạn đặt (nhãn tự tách, xuống dòng không để dấu · mồ côi). */}
          {closing && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-800">Đặt trước {formatVnTime(orderCutoff(deal.pickupEnd))}</span>}
        </p>
      </div>
    </article>
  );
}

/**
 * Thanh hành động cố định ở đáy màn hình điện thoại (giá + nút chính, như nút "Thêm vào giỏ" của Grab);
 * từ md trở lên trở về nằm trong luồng trang, ngay chỗ đặt.
 */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-green-100 bg-white/95 shadow-[0_-4px_12px_rgb(0_0_0/0.06)] backdrop-blur md:static md:mt-4 md:border-0 md:bg-transparent md:shadow-none md:backdrop-blur-none">
      {/* Không dùng .safe-x (CSS ngoài layer, thắng md:pl-0) để từ md thanh thẳng hàng với nội dung thẻ. */}
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-3 py-2.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] md:py-0 md:pl-0 md:pr-0">
        {children}
      </div>
    </div>
  );
}

/** Link chỉ đường Google Maps tới tọa độ quán (mở ứng dụng bản đồ trên điện thoại). */
export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function IconLink({ href, icon, children, external = false }: { href: string; icon: Parameters<typeof Icon>[0]["name"]; children: ReactNode; external?: boolean }) {
  const cls = "inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-brand-700 bg-white px-3 text-sm font-semibold text-brand-800 hover:bg-brand-50";
  const body = (
    <>
      <Icon name={icon} className="size-5" />
      {children}
    </>
  );
  if (external)
    return (
      <a href={href} target="_blank" rel="noreferrer" className={cls}>
        {body}
        <span className="sr-only"> (mở trang mới)</span>
      </a>
    );
  return href.startsWith("tel:") ? (
    <a href={href} className={cls}>
      {body}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {body}
    </Link>
  );
}

/** Sao đánh giá: ký tự ★☆ ẩn với trình đọc màn hình (đọc thành "ngôi sao đen…"), thay bằng chữ "4 trên 5 sao". */
export function Stars({ rating }: { rating: number }) {
  return (
    <>
      <span aria-hidden="true" className="text-amber-700">
        {"★".repeat(rating)}
        {"☆".repeat(5 - rating)}
      </span>
      <span className="sr-only">{rating} trên 5 sao</span>
    </>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-brand-50 p-2.5 sm:p-3">
      <div className="text-xs font-medium leading-snug text-gray-700">{label}</div>
      <div className="text-base font-bold text-brand-900 sm:text-lg">{value}</div>
    </div>
  );
}

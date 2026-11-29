// Thành phần giao diện dùng chung (server-safe).
import Link from "next/link";
import type { ReactNode } from "react";
import { formatVnd } from "../lib/rules/money";
import { STATUS_LABEL, type OrderStatus } from "../lib/rules/order";

export const STORE_TYPE_LABEL = { bakery: "Tiệm bánh", cafe: "Cà phê", rice: "Quán cơm" } as const;
export const STORE_TYPE_ICON = { bakery: "🥐", cafe: "☕", rice: "🍚" } as const;

const WIDTH = { narrow: "max-w-md", form: "max-w-2xl", default: "max-w-4xl", wide: "max-w-6xl" } as const;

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

export function Price({ price, original }: { price: number; original?: number }) {
  const pct = original ? Math.round((1 - price / original) * 100) : 0;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-2">
      <span className="text-xl font-extrabold text-brand-800">{formatVnd(price)}</span>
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

export function LinkButton({ href, children, variant = "primary" }: { href: string; children: ReactNode; variant?: "primary" | "secondary" }) {
  const cls =
    variant === "primary"
      ? "bg-brand-700 text-white hover:bg-brand-800"
      : "border border-brand-700 bg-white text-brand-800 hover:bg-brand-50";
  return (
    <Link href={href} className={`inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 font-semibold ${cls}`}>
      {children}
    </Link>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-green-300 bg-white p-6 text-center text-gray-700">{children}</p>;
}

/** Ảnh deal/quán từ R2; không có ảnh ⇒ ô biểu tượng (ảnh trang trí alt=""). */
export function DealImage({ imageKey, alt, type, className = "" }: { imageKey: string | null; alt: string; type: keyof typeof STORE_TYPE_ICON; className?: string }) {
  if (imageKey) return <img src={`/img/${imageKey}`} alt={alt} className={`aspect-video w-full rounded-xl object-cover sm:aspect-[4/3] ${className}`} loading="lazy" />;
  return (
    <div className={`flex aspect-video w-full items-center justify-center rounded-xl bg-brand-100 text-5xl sm:aspect-[4/3] ${className}`} aria-hidden="true">
      {STORE_TYPE_ICON[type]}
    </div>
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

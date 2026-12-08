"use client";

// Menu chính: thanh trên (từ md) và thanh dưới (điện thoại), có trạng thái "đang ở trang này" (aria-current).
// Trang chi tiết deal và trang thanh toán có thanh hành động riêng ở đáy (kiểu Grab) nên ẩn thanh menu dưới.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

export type NavItem = { href: string; label: string; icon: IconName };

/** Trang có thanh hành động cố định ở đáy ⇒ không hiện thanh menu dưới. */
const FOCUS_ROUTES = [/^\/deal\/[^/]+$/, /^\/thanh-toan\/[^/]+$/];

function matches(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/" || pathname.startsWith("/deal/") || pathname.startsWith("/cua-hang/");
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Mục đang chọn: khớp dài nhất ("/quan/don-hang" không làm sáng "/quan"). */
export function activeHref(pathname: string, items: NavItem[]): string | null {
  let best: string | null = null;
  for (const it of items) if (matches(pathname, it.href) && (best === null || it.href.length > best.length)) best = it.href;
  return best;
}

export function MainNav({ items, variant }: { items: NavItem[]; variant: "top" | "bottom" }) {
  const pathname = usePathname() ?? "/";
  const active = activeHref(pathname, items);

  if (variant === "top") {
    return (
      <nav aria-label="Điều hướng chính" className="hidden md:block">
        <ul className="flex items-center gap-1">
          {items.map((n) => {
            const on = n.href === active;
            return (
              <li key={n.href}>
                <Link
                  href={n.href}
                  aria-current={on ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ${on ? "bg-brand-50 text-brand-800" : "text-gray-800 hover:bg-brand-50 hover:text-brand-800"}`}
                >
                  <Icon name={n.icon} className="size-5" />
                  {n.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }

  if (FOCUS_ROUTES.some((re) => re.test(pathname))) return null;
  return (
    <nav aria-label="Điều hướng chính" className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-green-100 bg-white md:hidden">
      <ul className="mx-auto flex max-w-xl">
        {items.map((n) => {
          const on = n.href === active;
          return (
            <li key={n.href} className="min-w-0 flex-1">
              <Link
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1 text-center text-[0.7rem] leading-tight min-[380px]:text-xs ${on ? "font-bold text-brand-800" : "font-medium text-gray-700 hover:text-brand-800"}`}
              >
                {on && <span aria-hidden="true" className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-brand-700" />}
                <Icon name={n.icon} className={`size-6 ${on ? "stroke-[2.4]" : ""}`} />
                <span className="max-w-full truncate">{n.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

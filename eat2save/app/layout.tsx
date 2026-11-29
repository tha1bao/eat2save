import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { pageActor } from "@/src/lib/server/page";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "EatTwoSave – Deal đồ ăn ngon giá cứu trợ ở Hòa Lạc", template: "%s · EatTwoSave" },
  description: "Mua đồ ăn còn ngon dư cuối ngày giá giảm 20–40% từ tiệm bánh, quán cà phê, quán cơm ở Hòa Lạc. Đặt online, tự đến lấy.",
};

// viewportFit=cover để dùng env(safe-area-inset-*) trên iPhone có tai thỏ / Dynamic Island.
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#15803d" };

type NavItem = { href: string; label: string; icon: string };

const NAV: Record<"guest" | "customer" | "merchant" | "admin", NavItem[]> = {
  guest: [
    { href: "/", label: "Deal", icon: "🛍️" },
    { href: "/dang-nhap", label: "Đăng nhập", icon: "👤" },
  ],
  customer: [
    { href: "/", label: "Deal", icon: "🛍️" },
    { href: "/don-hang", label: "Đơn của tôi", icon: "🧾" },
    { href: "/vi-diem", label: "Điểm", icon: "🌱" },
    { href: "/tai-khoan", label: "Tài khoản", icon: "👤" },
  ],
  merchant: [
    { href: "/quan", label: "Hôm nay", icon: "🏪" },
    { href: "/quan/dang-deal", label: "Đăng deal", icon: "➕" },
    { href: "/quan/quet-ma", label: "Quét mã", icon: "📷" },
    { href: "/quan/don-hang", label: "Đơn", icon: "🧾" },
    { href: "/quan/doanh-thu", label: "Doanh thu", icon: "💰" },
  ],
  admin: [
    { href: "/admin", label: "Tổng quan", icon: "📊" },
    { href: "/admin/quan", label: "Quán", icon: "🏪" },
    { href: "/admin/khieu-nai", label: "Khiếu nại", icon: "⚠️" },
    { href: "/admin/doi-soat", label: "Đối soát", icon: "💰" },
    { href: "/admin/cau-hinh", label: "Cấu hình", icon: "⚙️" },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const actor = await pageActor().catch(() => null);
  const nav = NAV[actor?.role ?? "guest"];
  const home = actor?.role === "merchant" ? "/quan" : actor?.role === "admin" ? "/admin" : "/";
  return (
    <html lang="vi">
      <body className="min-h-dvh bg-[#f7fbf7] text-gray-900">
        <a href="#noi-dung" className="skip-link">
          Bỏ qua đến nội dung chính
        </a>
        <header className="sticky top-0 z-30 border-b border-green-100 bg-white/95 backdrop-blur" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <div className="safe-x mx-auto flex max-w-6xl items-center justify-between gap-3 py-3 sm:px-4 lg:px-6">
            <Link href={home} className="flex shrink-0 items-center gap-2 text-lg font-extrabold text-brand-800">
              <span aria-hidden="true">🌿</span> EatTwoSave
            </Link>
            {/* Máy tính / tablet ngang: menu nằm trên thanh đầu trang */}
            <nav aria-label="Điều hướng chính" className="hidden md:block">
              <ul className="flex items-center gap-1">
                {nav.map((n) => (
                  <li key={n.href}>
                    <Link href={n.href} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-gray-800 hover:bg-brand-50 hover:text-brand-800">
                      <span aria-hidden="true">{n.icon}</span>
                      {n.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <span className="min-w-0 truncate text-sm text-gray-700 md:max-w-48">{actor ? actor.name : "Hòa Lạc"}</span>
          </div>
        </header>
        {children}
        {/* Điện thoại / tablet dọc: thanh menu dưới, chừa vùng thanh home */}
        <nav aria-label="Điều hướng chính" className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-green-100 bg-white md:hidden">
          <ul className="mx-auto flex max-w-xl">
            {nav.map((n) => (
              <li key={n.href} className="min-w-0 flex-1">
                <Link href={n.href} className="flex min-h-14 flex-col items-center justify-center px-1 py-1 text-center text-[0.7rem] font-medium leading-tight text-gray-800 hover:text-brand-800 min-[380px]:text-xs">
                  <span aria-hidden="true" className="text-lg">
                    {n.icon}
                  </span>
                  <span className="max-w-full truncate">{n.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { pageActor } from "@/src/lib/server/page";
import { Icon } from "@/src/components/icons";
import { MainNav, type NavItem } from "@/src/components/MainNav";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Eat2Save – Deal đồ ăn ngon giá cứu trợ ở Hòa Lạc", template: "%s · Eat2Save" },
  description: "Mua đồ ăn còn ngon dư cuối ngày giá giảm 20–40% từ tiệm bánh, quán cà phê, quán cơm ở Hòa Lạc. Đặt online, tự đến lấy.",
};

// viewportFit=cover để dùng env(safe-area-inset-*) trên iPhone có tai thỏ / Dynamic Island.
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#15803d" };

const NAV: Record<"guest" | "customer" | "merchant" | "admin", NavItem[]> = {
  guest: [
    { href: "/", label: "Deal", icon: "deal" },
    { href: "/ban-do", label: "Bản đồ", icon: "map" },
    { href: "/dang-nhap", label: "Đăng nhập", icon: "account" },
  ],
  customer: [
    { href: "/", label: "Deal", icon: "deal" },
    { href: "/ban-do", label: "Bản đồ", icon: "map" },
    { href: "/don-hang", label: "Đơn của tôi", icon: "orders" },
    { href: "/vi-diem", label: "Điểm", icon: "points" },
    { href: "/tai-khoan", label: "Tài khoản", icon: "account" },
  ],
  merchant: [
    { href: "/quan", label: "Hôm nay", icon: "store" },
    { href: "/quan/dang-deal", label: "Đăng deal", icon: "plus" },
    { href: "/quan/quet-ma", label: "Quét mã", icon: "scan" },
    { href: "/quan/don-hang", label: "Đơn", icon: "list" },
    { href: "/quan/doanh-thu", label: "Doanh thu", icon: "revenue" },
  ],
  admin: [
    { href: "/admin", label: "Tổng quan", icon: "dashboard" },
    { href: "/admin/quan", label: "Quán", icon: "store" },
    { href: "/admin/khieu-nai", label: "Khiếu nại", icon: "alert" },
    { href: "/admin/doi-soat", label: "Đối soát", icon: "revenue" },
    { href: "/admin/cau-hinh", label: "Cấu hình", icon: "settings" },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const actor = await pageActor().catch(() => null);
  const nav = NAV[actor?.role ?? "guest"];
  const home = actor?.role === "merchant" ? "/quan" : actor?.role === "admin" ? "/admin" : "/";
  const staff = actor?.role === "merchant" || actor?.role === "admin";
  return (
    <html lang="vi">
      <body className="min-h-dvh bg-[#f7fbf7] text-gray-900">
        <a href="#noi-dung" className="skip-link">
          Bỏ qua đến nội dung chính
        </a>
        <header className="sticky top-0 z-30 border-b border-green-100 bg-white/95 backdrop-blur" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <div className="safe-x mx-auto flex max-w-6xl items-center justify-between gap-3 py-2 sm:px-4 lg:px-6">
            <Link href={home} className="flex min-h-11 shrink-0 items-center gap-2 text-lg font-extrabold text-brand-800">
              <span aria-hidden="true">🌿</span> Eat2Save
            </Link>
            {/* Máy tính / tablet ngang: menu nằm trên thanh đầu trang */}
            <MainNav items={nav} variant="top" />
            {staff ? (
              <span className="min-w-0 truncate text-sm text-gray-700 md:max-w-48">{actor.name}</span>
            ) : (
              // Như ô "giao đến" của Grab: cho biết đang xem khu nào, bấm vào ra bản đồ quán.
              <Link
                href="/ban-do"
                aria-label="Hòa Lạc – xem bản đồ quán"
                className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-brand-50 px-3 text-sm font-semibold text-brand-800 hover:bg-brand-100"
              >
                <Icon name="pin" className="size-4" />
                Hòa Lạc
              </Link>
            )}
          </div>
        </header>
        {children}
        {/* Điện thoại / tablet dọc: thanh menu dưới, chừa vùng thanh home */}
        <MainNav items={nav} variant="bottom" />
      </body>
    </html>
  );
}

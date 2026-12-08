import Link from "next/link";

const LINKS = [
  ["/admin", "Tổng quan"],
  ["/admin/quan", "Quán"],
  ["/admin/don-hang", "Đơn"],
  ["/admin/khieu-nai", "Khiếu nại"],
  ["/admin/hoan-tien", "Hoàn tiền"],
  ["/admin/giao-dich", "GD cần xử lý"],
  ["/admin/doi-soat", "Đối soát"],
  ["/admin/cau-hinh", "Cấu hình"],
] as const;

export function AdminNav({ current }: { current: string }) {
  return (
    <nav aria-label="Menu admin" className="no-scrollbar relative -mx-3 mb-4 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      {LINKS.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={current === href ? "page" : undefined}
          className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-3 text-sm font-semibold ${current === href ? "border-brand-700 bg-brand-700 text-white" : "border-gray-400 bg-white text-gray-900"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

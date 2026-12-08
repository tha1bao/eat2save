import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePageActor } from "@/src/lib/server/page";
import { Card, Page } from "@/src/components/ui";
import { StoreForm } from "../StoreForm";

export const dynamic = "force-dynamic";

export default async function RegisterStore() {
  const actor = await requirePageActor("/quan/dang-ky");
  if (actor.role === "admin") redirect("/admin");
  return (
    <Page width="form" title={actor.role === "merchant" ? "Thêm cửa hàng" : "Đăng ký cửa hàng"} back={actor.role === "merchant" ? { href: "/quan", label: "Về trang quán" } : undefined}>
      {actor.role === "customer" && (
        <p className="mb-3 text-sm text-gray-800">
          Tài khoản này sẽ chuyển thành tài khoản chủ quán (không đặt đơn được nữa). Nếu đã từng đặt đơn, hãy{" "}
          <Link href="/dang-ky?quan=1" className="font-semibold text-brand-800 underline">
            đăng ký cửa hàng bằng một tài khoản khác
          </Link>
          .
        </p>
      )}
      <Card>
        <StoreForm />
      </Card>
    </Page>
  );
}

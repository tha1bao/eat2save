import Link from "next/link";
import { countMyViews, personalizationAllowed } from "@/src/lib/data/discovery";
import { getDb } from "@/src/lib/server/context";
import { requirePageActor } from "@/src/lib/server/page";
import { Card, Page } from "@/src/components/ui";
import { SignOutButton } from "@/src/components/SignOutButton";
import { PersonalizationSettings } from "./PersonalizationSettings";
import { ReferralApply } from "./ReferralApply";

export const dynamic = "force-dynamic";

const ROLE = { customer: "Khách", merchant: "Chủ quán", admin: "Admin" } as const;

export default async function Account({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const actor = await requirePageActor("/tai-khoan");
  const { ref } = await searchParams;
  const db = getDb();
  const prefs = actor.role === "customer" ? await Promise.all([personalizationAllowed(db, actor), countMyViews(db, actor)]) : null;
  return (
    <Page width="form" title="Tài khoản">
      <Card>
        <p className="font-bold">{actor.name}</p>
        <p className="text-gray-800">{actor.email}</p>
        <p className="mt-1 text-sm text-gray-700">
          Vai trò: {ROLE[actor.role]} · Email {actor.emailVerified ? "đã xác minh" : "chưa xác minh"}
        </p>
        <div className="mt-4">
          <SignOutButton />
        </div>
      </Card>
      {actor.role === "customer" && (
        <>
          {prefs && (
            <section id="goi-y" aria-labelledby="goi-y-title" className="mt-4 scroll-mt-24 rounded-2xl border border-green-100 bg-white p-3.5 shadow-sm sm:p-4 lg:p-5">
              <PersonalizationSettings enabled={prefs[0]} views={prefs[1]} />
            </section>
          )}
          <Card className="mt-4">
            <h2 className="font-bold">Nhập mã giới thiệu</h2>
            <p className="mb-2 text-sm text-gray-800">Chỉ nhập được trước đơn đầu tiên.</p>
            <ReferralApply initial={ref ?? ""} />
          </Card>
          <Card className="mt-4">
            <h2 className="font-bold">Bạn là chủ quán?</h2>
            <p className="text-sm text-gray-800">Mỗi tài khoản chỉ có một vai trò. Nếu tài khoản này đã đặt đơn, hãy đăng ký cửa hàng bằng một email khác.</p>
            <Link href="/quan/dang-ky" className="mt-2 inline-block font-semibold text-brand-800 underline">
              Đăng ký cửa hàng
            </Link>
          </Card>
        </>
      )}
    </Page>
  );
}

import Link from "next/link";
import { safeRedirect } from "@/src/lib/rules/redirect";
import { devMailboxEnabled, getEnv } from "@/src/lib/server/context";
import { Card, Page } from "@/src/components/ui";
import { SignUpForm } from "./SignUpForm";

export const dynamic = "force-dynamic";

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string; quan?: string; ref?: string }> }) {
  const sp = await searchParams;
  const merchant = sp.quan === "1";
  const next = merchant ? "/quan/dang-ky" : safeRedirect(sp.next);
  const google = !!(getEnv().GOOGLE_CLIENT_ID && getEnv().GOOGLE_CLIENT_SECRET);
  return (
    <Page width="narrow" title={merchant ? "Đăng ký cửa hàng" : "Tạo tài khoản"}>
      <Card>
        {merchant && <p className="mb-3 text-sm text-gray-800">Bước 1: tạo tài khoản chủ quán (dùng email riêng, không dùng chung tài khoản mua hàng). Bước 2: điền thông tin quán và chờ E2S duyệt.</p>}
        <SignUpForm next={next} google={google && !merchant} referral={merchant ? "" : (sp.ref ?? "")} devMailbox={devMailboxEnabled()} />
        <p className="mt-4 text-sm">
          Đã có tài khoản?{" "}
          <Link href={`/dang-nhap?next=${encodeURIComponent(next)}`} className="font-semibold text-brand-800 underline">
            Đăng nhập
          </Link>
        </p>
      </Card>
    </Page>
  );
}

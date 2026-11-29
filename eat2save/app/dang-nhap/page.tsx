import Link from "next/link";
import { redirect } from "next/navigation";
import { safeRedirect } from "@/src/lib/rules/redirect";
import { getEnv } from "@/src/lib/server/context";
import { pageActor } from "@/src/lib/server/page";
import { Card, Page } from "@/src/components/ui";
import { SignInForm } from "./SignInForm";

export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeRedirect((await searchParams).next);
  const actor = await pageActor();
  if (actor) redirect(next !== "/" ? next : actor.role === "merchant" ? "/quan" : actor.role === "admin" ? "/admin" : "/");
  const google = !!(getEnv().GOOGLE_CLIENT_ID && getEnv().GOOGLE_CLIENT_SECRET);
  return (
    <Page width="narrow" title="Đăng nhập">
      <Card>
        <SignInForm next={next} google={google} />
        <p className="mt-4 text-sm">
          Chưa có tài khoản?{" "}
          <Link href={`/dang-ky?next=${encodeURIComponent(next)}`} className="font-semibold text-brand-800 underline">
            Đăng ký
          </Link>{" "}
          ·{" "}
          <Link href="/quen-mat-khau" className="font-semibold text-brand-800 underline">
            Quên mật khẩu
          </Link>
        </p>
        <p className="mt-2 text-sm">
          Bạn là chủ quán?{" "}
          <Link href="/dang-ky?quan=1" className="font-semibold text-brand-800 underline">
            Đăng ký cửa hàng
          </Link>
        </p>
      </Card>
    </Page>
  );
}

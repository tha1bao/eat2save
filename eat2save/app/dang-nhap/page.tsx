import Link from "next/link";
import { redirect } from "next/navigation";
import { safeRedirect } from "@/src/lib/rules/redirect";
import { googleSignInError } from "@/src/lib/rules/signin";
import { emailLoginEnabled, googleLoginEnabled } from "@/src/lib/server/context";
import { pageActor } from "@/src/lib/server/page";
import { Alert } from "@/src/components/form";
import { Card, Page } from "@/src/components/ui";
import { SignInForm } from "./SignInForm";

export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeRedirect(sp.next);
  const actor = await pageActor();
  if (actor) redirect(next !== "/" ? next : actor.role === "merchant" ? "/quan" : actor.role === "admin" ? "/admin" : "/");
  const google = googleLoginEnabled();
  const emailLogin = emailLoginEnabled(); // BR-41
  return (
    <Page width="narrow" title="Đăng nhập">
      <Card>
        {!emailLogin && (
          <p className="mb-3 text-gray-800">
            {google
              ? "Đăng nhập bằng tài khoản Google: không cần mật khẩu, không phải chờ email xác minh. Lần đầu đăng nhập sẽ tự tạo tài khoản."
              : "Đăng nhập đang tạm đóng để bảo trì, vui lòng quay lại sau."}
          </p>
        )}
        <Alert kind="error">{googleSignInError(sp.error, emailLogin)}</Alert>
        <SignInForm next={next} google={google} emailLogin={emailLogin} />
        {emailLogin && (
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
        )}
        <p className={`${emailLogin ? "mt-2" : "mt-4"} text-sm`}>
          Bạn là chủ quán?{" "}
          <Link href="/dang-ky?quan=1" className="font-semibold text-brand-800 underline">
            Đăng ký cửa hàng
          </Link>
        </p>
      </Card>
    </Page>
  );
}

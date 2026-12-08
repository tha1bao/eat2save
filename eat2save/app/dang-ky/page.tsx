import { headers } from "next/headers";
import Link from "next/link";
import { safeRedirect } from "@/src/lib/rules/redirect";
import { googleSignInError } from "@/src/lib/rules/signin";
import { devMailboxEnabled, emailLoginEnabled, googleLoginEnabled } from "@/src/lib/server/context";
import { Alert } from "@/src/components/form";
import { Card, Page } from "@/src/components/ui";
import { SignUpForm } from "./SignUpForm";

export const dynamic = "force-dynamic";

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string; quan?: string; ref?: string; error?: string }> }) {
  const sp = await searchParams;
  const merchant = sp.quan === "1";
  const next = merchant ? "/quan/dang-ky" : safeRedirect(sp.next);
  const emailLogin = emailLoginEnabled(); // BR-41
  // Email đang mở: chủ quán tạo tài khoản bằng email riêng (như trước). Chỉ còn Google: chủ quán cũng dùng Google.
  const google = googleLoginEnabled() && (!merchant || !emailLogin);
  // Google báo lỗi ⇒ quay lại chính trang này (giữ ?quan=1 / ?next= / ?ref= nếu ref đúng dạng mã giới thiệu).
  const keepRef = sp.ref && /^[A-Za-z0-9]{1,8}$/.test(sp.ref) ? `&ref=${sp.ref}` : "";
  const self = merchant ? "/dang-ky?quan=1" : `/dang-ky?next=${encodeURIComponent(next)}${keepRef}`;

  let intro: string | null = null;
  if (!emailLogin && !google) intro = "Đăng ký đang tạm đóng để bảo trì, vui lòng quay lại sau.";
  else if (merchant)
    intro = emailLogin
      ? "Bước 1: tạo tài khoản chủ quán (dùng email riêng, không dùng chung tài khoản mua hàng). Bước 2: điền thông tin quán và chờ E2S duyệt."
      : "Bước 1: đăng nhập bằng một tài khoản Google dành riêng cho quán (không dùng tài khoản bạn vẫn đặt đồ ăn, vì tài khoản này sẽ thành tài khoản chủ quán). Bước 2: điền thông tin quán và chờ E2S duyệt.";
  else if (!emailLogin) intro = "Đăng ký bằng tài khoản Google: xong ngay, không cần mật khẩu, không phải chờ email xác minh.";

  return (
    <Page width="narrow" title={merchant ? "Đăng ký cửa hàng" : "Tạo tài khoản"}>
      <Card>
        {intro && <p className={`mb-3 text-gray-800 ${merchant ? "text-sm" : ""}`}>{intro}</p>}
        <Alert kind="error">{googleSignInError(sp.error, emailLogin)}</Alert>
        <SignUpForm
          next={next}
          google={google}
          emailLogin={emailLogin}
          merchant={merchant}
          referral={merchant ? "" : (sp.ref ?? "")}
          devMailbox={devMailboxEnabled((await headers()).get("host"))}
          errorCallbackURL={self}
        />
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

import { emailLoginEnabled } from "@/src/lib/server/context";
import { Card, Page } from "@/src/components/ui";
import { ForgotForm } from "./ForgotForm";
import { GoogleOnlyNotice } from "./GoogleOnlyNotice";

export const dynamic = "force-dynamic";

export default function ForgotPage() {
  return (
    <Page width="narrow" title="Quên mật khẩu" back={{ href: "/dang-nhap", label: "Đăng nhập" }}>
      {/* BR-41: chưa gửi được email ⇒ không có quên mật khẩu, chỉ còn Google. */}
      <Card>{emailLoginEnabled() ? <ForgotForm /> : <GoogleOnlyNotice />}</Card>
    </Page>
  );
}

import { Card, Page } from "@/src/components/ui";
import { ForgotForm } from "./ForgotForm";

export default function ForgotPage() {
  return (
    <Page width="narrow" title="Quên mật khẩu" back={{ href: "/dang-nhap", label: "Đăng nhập" }}>
      <Card>
        <ForgotForm />
      </Card>
    </Page>
  );
}

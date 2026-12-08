import { emailLoginEnabled } from "@/src/lib/server/context";
import { Card, Page } from "@/src/components/ui";
import { GoogleOnlyNotice } from "../quen-mat-khau/GoogleOnlyNotice";
import { ResetForm } from "./ResetForm";

export const dynamic = "force-dynamic";

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const sp = await searchParams;
  return (
    <Page width="narrow" title="Đặt lại mật khẩu">
      <Card>
        {/* BR-41: chưa gửi được email ⇒ không có đặt lại mật khẩu, chỉ còn Google. */}
        {!emailLoginEnabled() ? (
          <GoogleOnlyNotice />
        ) : sp.error || !sp.token ? (
          <p role="alert">Liên kết không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu lại.</p>
        ) : (
          <ResetForm token={sp.token} />
        )}
      </Card>
    </Page>
  );
}

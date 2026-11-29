import { Card, Page } from "@/src/components/ui";
import { ResetForm } from "./ResetForm";

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const sp = await searchParams;
  return (
    <Page width="narrow" title="Đặt lại mật khẩu">
      <Card>
        {sp.error || !sp.token ? <p role="alert">Liên kết không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu lại.</p> : <ResetForm token={sp.token} />}
      </Card>
    </Page>
  );
}

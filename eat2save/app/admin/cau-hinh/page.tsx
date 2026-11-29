import { getSettings } from "@/src/lib/data/settings";
import { getDb } from "@/src/lib/server/context";
import { requirePageRole } from "@/src/lib/server/page";
import { Card, Page } from "@/src/components/ui";
import { AdminNav } from "../AdminNav";
import { SettingsForm } from "../AdminActions";

export const dynamic = "force-dynamic";

export default async function AdminSettings() {
  await requirePageRole("admin", "/admin/cau-hinh");
  const settings = await getSettings(getDb());
  return (
    <Page width="form" title="Cấu hình phí & điểm">
      <AdminNav current="/admin/cau-hinh" />
      <Card>
        <SettingsForm initial={settings} />
      </Card>
    </Page>
  );
}

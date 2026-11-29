import { merchantContext } from "@/src/lib/server/merchant";
import { Card, Page } from "@/src/components/ui";
import { StoreSwitcher } from "@/src/components/StoreSwitcher";
import { DealForm } from "./DealForm";

export const dynamic = "force-dynamic";

export default async function NewDeal({ searchParams }: { searchParams: Promise<{ store?: string }> }) {
  const { store: sp } = await searchParams;
  const { stores, store } = await merchantContext("/quan/dang-deal", sp);
  return (
    <Page width="form" title="Đăng deal hôm nay" back={{ href: `/quan?store=${store.id}`, label: "Hôm nay" }}>
      <StoreSwitcher stores={stores} current={store} action="/quan/dang-deal" />
      <Card>
        <DealForm storeId={store.id} />
      </Card>
    </Page>
  );
}

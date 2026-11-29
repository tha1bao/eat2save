import { merchantContext } from "@/src/lib/server/merchant";
import { Card, Page } from "@/src/components/ui";
import { StoreSwitcher } from "@/src/components/StoreSwitcher";
import { PickupForm } from "./PickupForm";

export const dynamic = "force-dynamic";

export default async function Pickup({ searchParams }: { searchParams: Promise<{ store?: string }> }) {
  const { store: sp } = await searchParams;
  const { stores, store } = await merchantContext("/quan/quet-ma", sp);
  return (
    <Page width="narrow" title="Xác nhận lấy hàng" back={{ href: `/quan?store=${store.id}`, label: "Hôm nay" }}>
      <StoreSwitcher stores={stores} current={store} action="/quan/quet-ma" />
      <Card>
        <PickupForm storeId={store.id} />
      </Card>
    </Page>
  );
}

import { merchantContext } from "@/src/lib/server/merchant";
import { Card, Page } from "@/src/components/ui";
import { StoreSwitcher } from "@/src/components/StoreSwitcher";
import { StoreForm } from "../StoreForm";

export const dynamic = "force-dynamic";

export default async function StoreSettings({ searchParams }: { searchParams: Promise<{ store?: string }> }) {
  const { store: sp } = await searchParams;
  const { stores, store } = await merchantContext("/quan/cai-dat", sp);
  return (
    <Page width="form" title="Thông tin quán" back={{ href: `/quan?store=${store.id}`, label: "Hôm nay" }}>
      <StoreSwitcher stores={stores} current={store} action="/quan/cai-dat" />
      <Card>
        <StoreForm
          key={store.id}
          storeId={store.id}
          initial={{
            name: store.name,
            type: store.type,
            address: store.address,
            lat: store.lat,
            lng: store.lng,
            phone: store.phone,
            description: store.description,
            imageKey: store.imageKey,
            bankName: store.bankName,
            bankAccount: store.bankAccount,
            bankHolder: store.bankHolder,
            taxType: store.taxType,
          }}
        />
      </Card>
    </Page>
  );
}

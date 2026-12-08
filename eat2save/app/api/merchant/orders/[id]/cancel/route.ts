import { merchantCancelOrder, orderEmailInfo } from "@/src/lib/data/orders";
import { orderCancelledByStore } from "@/src/lib/email/templates";
import { cancelRefundAmount } from "@/src/lib/rules/cancel";
import { json, route, uuidParam } from "@/src/lib/server/api";
import { appUrl, sendEmail } from "@/src/lib/server/context";

// BR-21: quán hủy (hết hàng thật) ⇒ hoàn 100%.
export const POST = route<{ id: string }>(async ({ db, actor, now }, p) => {
  const order = await merchantCancelOrder(db, actor, uuidParam.parse(p.id), now);
  const info = await orderEmailInfo(db, order.id);
  if (info)
    await sendEmail(
      db,
      orderCancelledByStore(info.email, {
        storeName: info.store.name,
        storeAddress: info.store.address,
        dealTitle: info.deal.title,
        qty: order.qty,
        amount: cancelRefundAmount(order),
        pickupStart: info.deal.pickupStart,
        pickupEnd: info.deal.pickupEnd,
        url: appUrl(`/don-hang/${order.id}`),
      }),
    );
  return json({ ok: true });
});

import type { Settings } from "./settings";

/**
 * BR-26: voucher đơn đầu tự áp khi tài khoản chưa có đơn paid nào
 * và không có đơn nào khác đang giữ voucher (pending_payment).
 */
export function firstOrderVoucher(
  state: { hasPaidOrder: boolean; voucherHeldByOtherOrder: boolean },
  settings: Pick<Settings, "firstOrderVoucher">,
): number {
  if (state.hasPaidOrder || state.voucherHeldByOtherOrder) return 0;
  return settings.firstOrderVoucher;
}

/** BR-26: đơn expired / hủy / hoàn ⇒ trả lại quyền dùng voucher. */
export function releasesVoucher(newStatus: string): boolean {
  return newStatus === "expired" || newStatus === "refund_pending" || newStatus === "refunded";
}

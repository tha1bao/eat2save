import { describe, expect, it } from "vitest";
import { isClosingSoon, isDealOrderable, orderCutoff } from "../../src/lib/rules/deal";
import { canConfirmPickup, EARLY_PICKUP, isNoShow, pickupWindowFloor } from "../../src/lib/rules/pickup";
import { formatVnTime } from "../../src/lib/rules/time";
import { at } from "../helpers/fixtures";

describe("Trang chủ – hạn đặt, đơn sắp lấy", () => {
  it("BR-09 thẻ deal hiện 'Đặt trước HH:MM' khi còn ≤ 2 giờ tới giờ ngừng nhận đơn", () => {
    const end = at(19);
    expect(formatVnTime(orderCutoff(end))).toBe("18:30");
    expect(isClosingSoon(end, at(16, 29))).toBe(false); // còn 2 giờ 1 phút
    expect(isClosingSoon(end, at(16, 30))).toBe(true); // còn đúng 2 giờ
    expect(isClosingSoon(end, at(18, 29))).toBe(true);
    expect(isClosingSoon(end, at(18, 30))).toBe(false); // tới giờ ngừng nhận
    expect(isClosingSoon(end, at(19))).toBe(false);
    // Lúc thẻ còn hiện hạn đặt thì deal vẫn đặt được.
    for (const now of [at(16, 30), at(18), at(18, 29)]) expect(isDealOrderable({ status: "open", qtyRemaining: 1, pickupEnd: end }, now)).toBe(true);
  });

  it("BR-18 'Đơn sắp lấy' giữ đơn đến hết 30 phút sau giờ kết thúc, khớp mốc no-show (BR-19)", () => {
    const start = at(17);
    const end = at(19);
    const listed = (now: number) => end >= pickupWindowFloor(now);
    expect(listed(at(19, 30))).toBe(true);
    expect(listed(at(19, 30) + 1)).toBe(false);
    for (const now of [at(12), start - EARLY_PICKUP, at(18), end, at(19, 30), at(19, 30) + 1, at(21)]) {
      expect(listed(now)).toBe(!isNoShow({ status: "paid" }, end, now));
      if (now >= start - EARLY_PICKUP) expect(listed(now)).toBe(canConfirmPickup(now, start, end));
    }
  });
});

import { describe, expect, it } from "vitest";
import { orderPaid, pickupReminder, refundStatus, storeApproved } from "../../src/lib/email/templates";
import { EMAIL_MAX_AGE, emailDeadline, isEmailStale, pickupEmailExpiry, staleCreatedAtCutoff } from "../../src/lib/rules/email";
import { HOUR, MINUTE, vnDayStart } from "../../src/lib/rules/time";

// 29/11/2026 12:00 giờ VN
const NOON = Date.UTC(2026, 10, 29, 5, 0, 0);
const at = (h: number, m = 0) => vnDayStart(NOON) + h * HOUR + m * MINUTE;
const pickup = { pickupStart: at(18), pickupEnd: at(20) };

describe("Email quá hạn", () => {
  it("BR-42 thư chờ quá 24 giờ thì không gửi nữa (đúng 24 giờ cũng tính)", () => {
    const createdAt = at(12);
    expect(EMAIL_MAX_AGE).toBe(24 * HOUR);
    expect(isEmailStale({ createdAt }, createdAt)).toBe(false);
    expect(isEmailStale({ createdAt }, createdAt + 24 * HOUR - 1)).toBe(false);
    expect(isEmailStale({ createdAt }, createdAt + 24 * HOUR)).toBe(true);
    expect(isEmailStale({ createdAt, expiresAt: null }, createdAt + 3 * 24 * HOUR)).toBe(true);
  });

  it("BR-42 thư nhắc giờ lấy hết hạn khi tới giờ bắt đầu lấy", () => {
    expect(pickupEmailExpiry("reminder", pickup)).toBe(at(18));
    const reminder = { createdAt: at(17, 30), expiresAt: pickupEmailExpiry("reminder", pickup) };
    expect(isEmailStale(reminder, at(17, 59))).toBe(false);
    expect(isEmailStale(reminder, at(18))).toBe(true);
  });

  it("BR-42 thư đã thanh toán hết hạn khi qua giờ kết thúc lấy + 30 phút ân hạn", () => {
    expect(pickupEmailExpiry("paid", pickup)).toBe(at(20, 30));
    const paid = { createdAt: at(17), expiresAt: pickupEmailExpiry("paid", pickup) };
    expect(isEmailStale(paid, at(20, 29))).toBe(false);
    expect(isEmailStale(paid, at(20, 30))).toBe(true);
  });

  it("BR-42 hạn gửi là mốc sớm hơn giữa 24 giờ và hạn riêng; mốc lọc hàng loạt khớp isEmailStale", () => {
    expect(emailDeadline(at(12))).toBe(at(12) + 24 * HOUR);
    expect(emailDeadline(at(12), at(18))).toBe(at(18));
    expect(emailDeadline(at(12), at(12) + 48 * HOUR)).toBe(at(12) + 24 * HOUR);
    const now = at(15);
    const cutoff = staleCreatedAtCutoff(now);
    expect(isEmailStale({ createdAt: cutoff }, now)).toBe(true);
    expect(isEmailStale({ createdAt: cutoff + 1 }, now)).toBe(false);
  });

  it("BR-42 mẫu thư đã thanh toán và nhắc giờ lấy mang hạn riêng; thư khác chỉ theo 24 giờ", () => {
    const o = { storeName: "Quán A", storeAddress: "Hòa Lạc", dealTitle: "Combo S", qty: 1, amount: 25000, ...pickup, pickupCode: "ABC234", url: "http://localhost:5173/don-hang/1" };
    expect(orderPaid("khach@test.vn", o).expiresAt).toBe(at(20, 30));
    expect(pickupReminder("khach@test.vn", o).expiresAt).toBe(at(18));
    expect(refundStatus("khach@test.vn", "refunded", 25000, o.url).expiresAt).toBeUndefined();
    expect(storeApproved("quan@test.vn", "Quán A", o.url).expiresAt).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";
import { canCustomerCancel, canMerchantCancel } from "../../src/lib/rules/cancel";
import { canComplain, checkRefundAmount, complaintSlaDeadline, merchantDeduction } from "../../src/lib/rules/complaint";
import { checkComboItems, checkPickupWindow, checkReduceQty, isDealOrderable, isDealOver, pickupPhase } from "../../src/lib/rules/deal";
import { applyBps, formatVnd } from "../../src/lib/rules/money";
import { generatePaymentCode, isPaymentExpired, isValidQty, PAYMENT_CODE_RE, paymentDeadline } from "../../src/lib/rules/order";
import { payoutPeriodFor, settlePeriod, splitOrder, taxBpsFor } from "../../src/lib/rules/payout";
import { canConfirmPickup, generatePickupCode, isNoShow, PICKUP_CODE_RE } from "../../src/lib/rules/pickup";
import { arePointsExpired, clawbackAmount, earnsPoints, pointsEarned } from "../../src/lib/rules/points";
import { checkDiscount, COMBO_PRICES, computeAmountDue, validOriginalRange } from "../../src/lib/rules/pricing";
import { clientIp, isOverLimit, LIMITS } from "../../src/lib/rules/rateLimit";
import { safeRedirect } from "../../src/lib/rules/redirect";
import { checkReferral, referralRewardFor } from "../../src/lib/rules/referral";
import { canReview, reviewInputSchema } from "../../src/lib/rules/review";
import { canPlaceOrder, hasRole, resolveRole } from "../../src/lib/rules/roles";
import { emailPasswordEnabled, googleSignInError } from "../../src/lib/rules/signin";
import { DEFAULT_SETTINGS as S } from "../../src/lib/rules/settings";
import { addVnMonths, DAY, HOUR, MINUTE, upcomingHourMarks, vnDayStart, vnWeekStart } from "../../src/lib/rules/time";
import { checkUpload, detectImageType, MAX_UPLOAD_BYTES, randomImageKey, IMAGE_KEY_RE } from "../../src/lib/rules/upload";
import { firstOrderVoucher, releasesVoucher } from "../../src/lib/rules/voucher";
import { bankTransferInfo, decideWebhook, extractPaymentCode, verifySepayAuth } from "../../src/lib/rules/webhook";

// 29/11/2026 12:00 giờ VN
const NOON = Date.UTC(2026, 10, 29, 5, 0, 0);
const at = (h: number, m = 0) => vnDayStart(NOON) + h * HOUR + m * MINUTE;

describe("Tiện ích", () => {
  it("format tiền 35.000đ", () => {
    expect(formatVnd(35000)).toBe("35.000đ");
    expect(formatVnd(1250000)).toBe("1.250.000đ");
  });
  it("làm tròn nửa lên theo bps", () => {
    expect(applyBps(25000, 80)).toBe(200);
    expect(applyBps(12345, 150)).toBe(185); // 185.175
    expect(applyBps(100, 50)).toBe(1); // 0.5 ⇒ 1
  });
  it("tuần bắt đầu thứ Hai giờ VN", () => {
    // 29/11/2026 là Chủ nhật ⇒ thứ Hai 23/11/2026
    expect(vnWeekStart(NOON)).toBe(Date.UTC(2026, 10, 22, 17, 0, 0));
  });
  it("mốc lọc nhanh 'lấy sau': giờ tròn kế tiếp, cách 2 giờ, không quá 23:00", () => {
    expect(upcomingHourMarks(at(15, 20))).toEqual(["16:00", "18:00", "20:00"]);
    expect(upcomingHourMarks(at(16))).toEqual(["17:00", "19:00", "21:00"]);
    expect(upcomingHourMarks(at(21, 30))).toEqual(["22:00"]);
    expect(upcomingHourMarks(at(23, 10))).toEqual([]);
    expect(upcomingHourMarks(at(0, 5), 2, 1)).toEqual(["01:00", "02:00"]);
  });
  it("giai đoạn giờ lấy: sắp tới / đang lấy / đã qua", () => {
    expect(pickupPhase(at(16, 59), at(17), at(19))).toBe("upcoming");
    expect(pickupPhase(at(17), at(17), at(19))).toBe("open");
    expect(pickupPhase(at(19), at(17), at(19))).toBe("open");
    expect(pickupPhase(at(19, 1), at(17), at(19))).toBe("over");
  });
});

describe("Vai trò & đăng nhập", () => {
  it("BR-01 mặc định customer; admin chỉ khi email trong ADMIN_EMAILS và đã xác minh", () => {
    const admins = ["boss@e2s.vn"];
    expect(resolveRole({ email: "a@b.vn", emailVerified: true, role: null }, admins)).toBe("customer");
    expect(resolveRole({ email: "Boss@e2s.vn", emailVerified: false, role: "customer" }, admins)).toBe("customer");
    expect(resolveRole({ email: "boss@e2s.vn", emailVerified: true, role: "customer" }, admins)).toBe("admin");
    expect(resolveRole({ email: "m@b.vn", emailVerified: true, role: "merchant" }, admins)).toBe("merchant");
    // tự đặt role admin trong DB nhưng không có trong danh sách ⇒ không phải admin
    expect(resolveRole({ email: "x@b.vn", emailVerified: true, role: "admin" }, admins)).toBe("customer");
  });
  it("BR-02 kiểm vai trò ở server", () => {
    expect(hasRole({ role: "customer" }, "merchant")).toBe(false);
    expect(hasRole(null, "admin")).toBe(false);
    expect(hasRole({ role: "admin" }, "admin")).toBe(true);
  });
  it("BR-03 phải đăng nhập và đã xác minh email mới đặt đơn", () => {
    expect(canPlaceOrder(null)).toBe(false);
    expect(canPlaceOrder({ role: "customer", emailVerified: false })).toBe(false);
    expect(canPlaceOrder({ role: "customer", emailVerified: true })).toBe(true);
    expect(canPlaceOrder({ role: "merchant", emailVerified: true })).toBe(false);
  });
  it("BR-04 lần thứ 6 trong 1 phút bị chặn; IP lấy từ cf-connecting-ip", () => {
    expect(isOverLimit(5, LIMITS.auth)).toBe(false);
    expect(isOverLimit(6, LIMITS.auth)).toBe(true);
    const h = new Headers({ "cf-connecting-ip": "1.2.3.4", "x-forwarded-for": "9.9.9.9" });
    expect(clientIp(h)).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-forwarded-for": "9.9.9.9" }))).toBe("unknown");
  });
  it("BR-41 chỉ mở đăng nhập email khi gửi được thư (có domain) hoặc chạy local; còn lại chỉ Google", () => {
    const prod = "https://eat2save.example.workers.dev";
    expect(emailPasswordEnabled({ emailFromDomain: "eat2save.id.vn", appUrl: prod })).toBe(true);
    expect(emailPasswordEnabled({ emailFromDomain: "", appUrl: prod })).toBe(false);
    expect(emailPasswordEnabled({ emailFromDomain: "   ", appUrl: prod })).toBe(false);
    expect(emailPasswordEnabled({ emailFromDomain: undefined, appUrl: undefined })).toBe(false);
    // local: thư xem ở /dev/mailbox
    expect(emailPasswordEnabled({ emailFromDomain: "", appUrl: "http://localhost:5173" })).toBe(true);
    expect(emailPasswordEnabled({ emailFromDomain: "", appUrl: "http://127.0.0.1:8787" })).toBe(true);
    expect(emailPasswordEnabled({ emailFromDomain: "", appUrl: "http://[::1]:5173" })).toBe(true);
    // tên miền thật chỉ "giống" localhost thì không tính là local
    expect(emailPasswordEnabled({ emailFromDomain: "", appUrl: "https://localhost.evil.com" })).toBe(false);
    expect(emailPasswordEnabled({ emailFromDomain: "", appUrl: "không phải url" })).toBe(false);
  });
  it("BR-41 lỗi đăng nhập Google hiện bằng tiếng Việt, mã lạ không hiện nguyên văn", () => {
    expect(googleSignInError(undefined, false)).toBeNull();
    expect(googleSignInError("", false)).toBeNull();
    expect(googleSignInError("account_not_linked", true)).toMatch(/chưa xác minh/);
    expect(googleSignInError("account_not_linked", false)).toMatch(/liên hệ E2S/);
    expect(googleSignInError("access_denied", false)).toMatch(/hủy/);
    expect(googleSignInError("state_mismatch", false)).toMatch(/đăng nhập lại/);
    const odd = googleSignInError("<b>Tài khoản bị khóa, gọi 0900</b>", false);
    expect(odd).toBe("Đăng nhập Google không thành công, vui lòng thử lại.");
  });
  it("redirect sau đăng nhập chỉ cho đường dẫn nội bộ", () => {
    expect(safeRedirect("/don-hang")).toBe("/don-hang");
    expect(safeRedirect("//evil.com")).toBe("/");
    expect(safeRedirect("/\\evil.com")).toBe("/");
    expect(safeRedirect("https://evil.com")).toBe("/");
  });
});

describe("Cửa hàng & deal", () => {
  it("BR-05 chỉ quán active mới hiện deal (lọc ở lớp dữ liệu – xem data test)", () => {
    expect(isDealOrderable({ status: "open", qtyRemaining: 2, pickupEnd: at(20) }, at(12))).toBe(true);
  });
  it("BR-06 combo S 25.000đ: giá gốc hợp lệ 31.250đ – 41.666đ", () => {
    expect(validOriginalRange(COMBO_PRICES.S)).toEqual({ min: 31250, max: 41666 });
    expect(checkDiscount(25000, 31250).ok).toBe(true);
    expect(checkDiscount(25000, 41666).ok).toBe(true);
  });
  it("BR-06 từ chối giảm 45% và giảm 10%, báo rõ khoảng giá gốc", () => {
    const r = checkDiscount(25000, 45455); // ~45%
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain("31.250đ đến 41.666đ");
    expect(checkDiscount(25000, 41667).ok).toBe(false); // vượt 40% một chút, không làm tròn
    expect(checkDiscount(25000, 31249).ok).toBe(false);
    expect(checkDiscount(45000, 75000).ok).toBe(true); // đúng 40%
  });
  it("BR-07 combo phải có ít nhất 1 món", () => {
    expect(checkComboItems([]).ok).toBe(false);
    expect(checkComboItems([{ name: "  ", quantity: 1 }]).ok).toBe(false);
    expect(checkComboItems([{ name: "Bánh mì", quantity: 2 }]).ok).toBe(true);
  });
  it("BR-08 khung ≥ 30 phút, trong ngày hôm nay, không giới hạn 4 giờ", () => {
    expect(checkPickupWindow(at(7), at(8), at(21)).ok).toBe(true); // 13 giờ: hợp lệ
    expect(checkPickupWindow(at(12), at(13), at(13, 20)).ok).toBe(false); // < 30 phút
    expect(checkPickupWindow(at(12), at(13), at(23, 59)).ok).toBe(true);
    expect(checkPickupWindow(at(12), at(23), at(24, 30)).ok).toBe(false); // sang ngày mai
    expect(checkPickupWindow(at(12), at(11), at(12, 20)).ok).toBe(false); // kết thúc < 30 phút sau lúc đăng
  });
  it("BR-09 ngừng nhận đơn khi hết suất hoặc còn < 30 phút đến hết khung", () => {
    const d = { status: "open" as const, qtyRemaining: 3, pickupEnd: at(18) };
    expect(isDealOrderable(d, at(17, 30))).toBe(true);
    expect(isDealOrderable(d, at(17, 31))).toBe(false);
    expect(isDealOrderable({ ...d, qtyRemaining: 0 }, at(12))).toBe(false);
    expect(isDealOrderable({ ...d, status: "closed" }, at(12))).toBe(false);
    expect(isDealOver(d, at(18, 1))).toBe(true);
  });
  it("BR-10 không giảm số lượng dưới số suất đã giữ/bán", () => {
    expect(checkReduceQty(10, 6, 4).ok).toBe(true); // đã bán 4
    expect(checkReduceQty(10, 6, 3).ok).toBe(false);
    expect(checkReduceQty(10, 6, 11).ok).toBe(false);
  });
  it("BR-33 khung 20–40% chỉ xét giá quán đặt, voucher/điểm không làm giảm tiền quán", () => {
    // Deal giảm đúng 40% vẫn hợp lệ dù khách còn được voucher
    expect(checkDiscount(25000, 41666).ok).toBe(true);
    const a = computeAmountDue({ unitPrice: 25000, qty: 1, voucher: 5000, pointsRequested: 0, pointsBalance: 0, settings: S });
    expect(a.amountDue).toBe(20000);
    // tiền quán tính trên giá bán × SL, không trừ voucher
    expect(splitOrder(a.subtotal, 1500, 80, 0).gross).toBe(25000);
  });
});

describe("Đặt đơn & thanh toán", () => {
  it("BR-11 mỗi đơn 1–3 suất", () => {
    expect(isValidQty(1)).toBe(true);
    expect(isValidQty(3)).toBe(true);
    expect(isValidQty(0)).toBe(false);
    expect(isValidQty(4)).toBe(false);
    expect(isValidQty(1.5)).toBe(false);
    expect(isValidQty("2")).toBe(false);
  });
  it("BR-12 giữ suất nguyên tử (xem data test giữ suất đồng thời)", () => {
    expect(isDealOrderable({ status: "open", qtyRemaining: 1, pickupEnd: at(20) }, at(12))).toBe(true);
  });
  it("BR-13 hết hạn sau 15 phút, không vượt giờ kết thúc", () => {
    expect(paymentDeadline(at(12), at(20))).toBe(at(12, 15));
    expect(paymentDeadline(at(19, 50), at(20))).toBe(at(20));
    expect(isPaymentExpired({ status: "pending_payment", expiresAt: at(12, 15) }, at(12, 16))).toBe(true);
    expect(isPaymentExpired({ status: "paid", expiresAt: at(12, 15) }, at(12, 16))).toBe(false);
  });
  it("BR-14 mã thanh toán E2S + 8 hex ngẫu nhiên", () => {
    const codes = new Set(Array.from({ length: 500 }, generatePaymentCode));
    expect(codes.size).toBe(500);
    for (const c of codes) expect(c).toMatch(PAYMENT_CODE_RE);
  });
  it("BR-15 xác thực Apikey, chỉ xử lý tiền vào, thiếu tiền ⇒ xử lý tay", () => {
    expect(verifySepayAuth("Apikey secret123", "secret123")).toBe(true);
    expect(verifySepayAuth("Apikey wrong", "secret123")).toBe(false);
    expect(verifySepayAuth("Bearer secret123", "secret123")).toBe(false);
    expect(verifySepayAuth(null, "secret123")).toBe(false);
    expect(verifySepayAuth("Apikey ", "")).toBe(false);
    const order = { status: "pending_payment", amountDue: 20000, expiresAt: at(12, 15) };
    expect(decideWebhook({ transferType: "out", transferAmount: 20000 }, order, at(12))).toEqual({ action: "ignore", reason: "not_incoming" });
    expect(decideWebhook({ transferType: "in", transferAmount: 19000 }, order, at(12))).toEqual({ action: "manual", reason: "underpaid" });
    expect(decideWebhook({ transferType: "in", transferAmount: 20000 }, order, at(12))).toEqual({ action: "mark_paid", overpaid: 0 });
    expect(decideWebhook({ transferType: "in", transferAmount: 20000 }, null, at(12))).toEqual({ action: "manual", reason: "no_match" });
    expect(decideWebhook({ transferType: "in", transferAmount: 20000 }, order, at(12, 16))).toEqual({ action: "manual", reason: "expired" });
    expect(decideWebhook({ transferType: "in", transferAmount: 20000 }, { ...order, status: "paid" }, at(12))).toEqual({ action: "manual", reason: "not_pending" });
    expect(extractPaymentCode({ code: null, content: "chuyen tien e2s1a2b3c4d nhe" })).toBe("E2S1A2B3C4D");
  });
  it("BR-16 số tiền phải trả không âm, tối thiểu 1.000đ", () => {
    const r = computeAmountDue({ unitPrice: 5000, qty: 1, voucher: 5000, pointsRequested: 0, pointsBalance: 0, settings: S });
    expect(r.amountDue).toBe(1000);
    expect(r.voucherApplied).toBe(4000);
    const r2 = computeAmountDue({ unitPrice: 35000, qty: 2, voucher: 5000, pointsRequested: 1000, pointsBalance: 1000, settings: S });
    // trần điểm 30% × 70.000 = 21.000 ⇒ 4 khối = 20.000đ (400 điểm)
    expect(r2).toMatchObject({ subtotal: 70000, voucherApplied: 5000, pointsUsed: 400, pointsDiscount: 20000, amountDue: 45000 });
  });
  it("BR-34 chuyển dư: đơn vẫn paid, ghi nhận phần dư", () => {
    const order = { status: "pending_payment", amountDue: 20000, expiresAt: at(12, 15) };
    expect(decideWebhook({ transferType: "in", transferAmount: 25000 }, order, at(12))).toEqual({ action: "mark_paid", overpaid: 5000 });
  });
  it("BR-15 tìm mã trong nội dung ngân hàng đã chèn thêm chữ, kể cả khi SePay nhận diện ra mã khác", () => {
    expect(extractPaymentCode({ code: null, content: "MBVCB.3278461.E2S1A2B3C4D.CT tu 0123456789 NGUYEN VAN A" })).toBe("E2S1A2B3C4D");
    expect(extractPaymentCode({ code: "", content: "IBFT E2S00FFAA11 thanh toan" })).toBe("E2S00FFAA11");
    expect(extractPaymentCode({ code: "DH123456", content: "DH123456 E2S1A2B3C4D" })).toBe("E2S1A2B3C4D");
    expect(extractPaymentCode({ code: null, content: "chuyen tien an trua" })).toBeNull();
  });
  it("tài khoản nhận tiền: thiếu hoặc sai cấu hình ⇒ không hiện QR", () => {
    expect(bankTransferInfo({ SEPAY_BANK_CODE: "MBBank", SEPAY_BANK_ACCOUNT: "0123456789", SEPAY_ACCOUNT_NAME: " NGUYEN VAN A " })).toEqual({
      bank: "MBBank",
      account: "0123456789",
      holder: "NGUYEN VAN A",
    });
    expect(bankTransferInfo({})).toBeNull();
    expect(bankTransferInfo({ SEPAY_BANK_CODE: "MB Bank", SEPAY_BANK_ACCOUNT: "0123456789", SEPAY_ACCOUNT_NAME: "A" })).toBeNull();
    expect(bankTransferInfo({ SEPAY_BANK_CODE: "MBBank", SEPAY_BANK_ACCOUNT: "0123 456", SEPAY_ACCOUNT_NAME: "A" })).toBeNull();
    expect(bankTransferInfo({ SEPAY_BANK_CODE: "MBBank", SEPAY_BANK_ACCOUNT: "0123456789", SEPAY_ACCOUNT_NAME: "  " })).toBeNull();
  });
});

describe("Lấy hàng", () => {
  it("BR-17 mã lấy hàng 6 ký tự, không có O/0/I/1", () => {
    for (let i = 0; i < 300; i++) {
      const c = generatePickupCode();
      expect(c).toMatch(PICKUP_CODE_RE);
      expect(c).not.toMatch(/[O0I1]/);
    }
  });
  it("BR-18 xác nhận từ 15 phút trước giờ bắt đầu đến 30 phút sau giờ kết thúc", () => {
    expect(canConfirmPickup(at(16, 44), at(17), at(19))).toBe(false);
    expect(canConfirmPickup(at(16, 45), at(17), at(19))).toBe(true);
    expect(canConfirmPickup(at(19, 30), at(17), at(19))).toBe(true);
    expect(canConfirmPickup(at(19, 31), at(17), at(19))).toBe(false);
  });
  it("BR-19 quá giờ kết thúc 30 phút ⇒ no_show, không cộng điểm", () => {
    expect(isNoShow({ status: "paid" }, at(19), at(19, 30))).toBe(false);
    expect(isNoShow({ status: "paid" }, at(19), at(19, 31))).toBe(true);
    expect(isNoShow({ status: "completed" }, at(19), at(21))).toBe(false);
    expect(earnsPoints("no_show")).toBe(false);
  });
});

describe("Hủy, khiếu nại, hoàn tiền", () => {
  it("BR-20 tự hủy khi còn ≥ 60 phút trước giờ bắt đầu hoặc trong 10 phút đầu sau thanh toán", () => {
    const start = at(17);
    expect(canCustomerCancel({ status: "paid", paidAt: at(12) }, start, at(16))).toBe(true);
    expect(canCustomerCancel({ status: "paid", paidAt: at(12) }, start, at(16, 1))).toBe(false);
    // đặt khi khung đã bắt đầu: vẫn hủy được trong 10 phút đầu
    expect(canCustomerCancel({ status: "paid", paidAt: at(17, 30) }, start, at(17, 40))).toBe(true);
    expect(canCustomerCancel({ status: "paid", paidAt: at(17, 30) }, start, at(17, 41))).toBe(false);
    expect(canCustomerCancel({ status: "completed", paidAt: at(12) }, start, at(12, 1))).toBe(false);
  });
  it("BR-21 quán hủy được đơn đã thanh toán chưa lấy", () => {
    expect(canMerchantCancel({ status: "paid" })).toBe(true);
    expect(canMerchantCancel({ status: "completed" })).toBe(false);
  });
  it("BR-22 khiếu nại trong 24 giờ sau khi lấy, tối đa 3 ảnh, SLA 24 giờ", () => {
    const o = { status: "completed", completedAt: at(12) };
    expect(canComplain(o, false, 3, at(12) + 24 * HOUR).ok).toBe(true);
    expect(canComplain(o, false, 3, at(12) + 24 * HOUR + 1).ok).toBe(false);
    expect(canComplain(o, false, 4, at(13)).ok).toBe(false);
    expect(canComplain(o, true, 0, at(13)).ok).toBe(false);
    expect(canComplain({ status: "paid", completedAt: null }, false, 0, at(13)).ok).toBe(false);
    expect(complaintSlaDeadline(at(12))).toBe(at(12) + 24 * HOUR);
    expect(checkRefundAmount(10000, 20000)).toBe(true);
    expect(checkRefundAmount(25000, 20000)).toBe(false);
  });
  it("BR-23 hoàn tiền: voucher và điểm đã dùng được trả lại", () => {
    expect(releasesVoucher("refund_pending")).toBe(true);
    expect(releasesVoucher("refunded")).toBe(true);
  });
  it("BR-35 lỗi quán ⇒ trừ tiền quán (tối đa tiền quán nhận); lỗi khác ⇒ E2S chịu", () => {
    expect(merchantDeduction("merchant", 10000, 20825)).toBe(10000);
    expect(merchantDeduction("merchant", 30000, 20825)).toBe(20825);
    expect(merchantDeduction("other", 10000, 20825)).toBe(0);
  });
});

describe("Phí & đối soát", () => {
  it("BR-24 chia tiền: các khoản làm tròn trước khi trừ, tổng khớp giá trị đơn", () => {
    const s = splitOrder(35000, 1500, 80, 150);
    expect(s).toEqual({ gross: 35000, commission: 5250, paymentFee: 280, tax: 525, net: 28945 });
    for (const g of [25000, 33333, 45001, 99999]) {
      const x = splitOrder(g, 1500, 80, 150);
      expect(x.commission + x.paymentFee + x.tax + x.net).toBe(g);
    }
    expect(taxBpsFor("company", S)).toBe(0);
    expect(taxBpsFor("household", S)).toBe(150);
  });
  it("BR-25 kỳ đối soát hàng tuần thứ Hai → Chủ nhật; tiền kỳ không âm, phần trừ dư chuyển kỳ sau", () => {
    const p = payoutPeriodFor(NOON, "weekly");
    expect(p.start).toBe(vnWeekStart(NOON));
    expect(p.end - p.start).toBe(7 * DAY);
    expect(payoutPeriodFor(NOON, "daily").end - payoutPeriodFor(NOON, "daily").start).toBe(DAY);
    const bi = payoutPeriodFor(NOON, "biweekly");
    expect(bi.end - bi.start).toBe(14 * DAY);
    expect(NOON >= bi.start && NOON < bi.end).toBe(true);
    expect(settlePeriod([20000, 15000], [5000])).toEqual({ payable: 30000, carryOver: 0 });
    expect(settlePeriod([2000], [5000])).toEqual({ payable: 0, carryOver: 3000 });
  });
});

describe("Voucher, điểm, giới thiệu", () => {
  it("BR-26 voucher đơn đầu 5.000đ, chỉ một đơn giữ voucher", () => {
    expect(firstOrderVoucher({ hasPaidOrder: false, voucherHeldByOtherOrder: false }, S)).toBe(5000);
    expect(firstOrderVoucher({ hasPaidOrder: true, voucherHeldByOtherOrder: false }, S)).toBe(0);
    expect(firstOrderVoucher({ hasPaidOrder: false, voucherHeldByOtherOrder: true }, S)).toBe(0);
    expect(releasesVoucher("expired")).toBe(true);
  });
  it("BR-27 tích 1 điểm/1.000đ, đổi theo khối 100 điểm = 5.000đ, trần 30%, hết hạn sau 3 tháng không tích", () => {
    expect(pointsEarned(20000, S)).toBe(20);
    expect(pointsEarned(20999, S)).toBe(20);
    const r = computeAmountDue({ unitPrice: 25000, qty: 1, voucher: 0, pointsRequested: 250, pointsBalance: 250, settings: S });
    // trần 30% × 25.000 = 7.500 ⇒ 1 khối
    expect(r).toMatchObject({ pointsUsed: 100, pointsDiscount: 5000, amountDue: 20000 });
    const lastEarn = at(12);
    expect(arePointsExpired(lastEarn, addVnMonths(lastEarn, 3) - 1, S)).toBe(false);
    expect(arePointsExpired(lastEarn, addVnMonths(lastEarn, 3), S)).toBe(true);
    expect(arePointsExpired(null, at(12), S)).toBe(false);
  });
  it("BR-28 không tự giới thiệu, một lần, tối đa 20 lượt thưởng/tháng", () => {
    expect(checkReferral("u1", "u1", false).ok).toBe(false);
    expect(checkReferral("u1", "u2", true).ok).toBe(false);
    expect(checkReferral(null, "u2", false).ok).toBe(false);
    expect(checkReferral("u1", "u2", false).ok).toBe(true);
    expect(referralRewardFor(19, S)).toBe(50);
    expect(referralRewardFor(20, S)).toBe(0);
  });
  it("BR-29 trừ lại điểm khi hoàn tiền, số dư không âm", () => {
    expect(clawbackAmount(30, 20)).toBe(20);
    expect(clawbackAmount(10, 20)).toBe(10);
    expect(clawbackAmount(0, 20)).toBe(0);
  });
});

describe("Đánh giá, email, ảnh", () => {
  it("BR-30 chỉ đơn completed, 1 lần, trong 7 ngày, 1–5 sao, ≤ 500 ký tự", () => {
    const o = { status: "completed", completedAt: at(12) };
    expect(canReview(o, false, at(12) + 7 * DAY)).toBe(true);
    expect(canReview(o, false, at(12) + 7 * DAY + 1)).toBe(false);
    expect(canReview(o, true, at(13))).toBe(false);
    expect(canReview({ status: "no_show", completedAt: null }, false, at(13))).toBe(false);
    expect(reviewInputSchema.safeParse({ rating: 6, comment: "" }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ rating: 5, comment: "x".repeat(501) }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ rating: 4, comment: "ngon" }).success).toBe(true);
  });
  it("BR-32 L-12 ảnh nhận theo nội dung file (exe đổi đuôi .png bị từ chối), ≤ 2 MB (ảnh 3 MB bị từ chối), tên do server sinh", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const webp = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");
    const exe = new TextEncoder().encode("MZ\x90\x00 this is exe");
    expect(detectImageType(png)).toBe("image/png");
    expect(detectImageType(jpg)).toBe("image/jpeg");
    expect(detectImageType(webp)).toBe("image/webp");
    // Tên/đuôi file không được dùng: chỉ nội dung quyết định (exe đặt tên "anh.png" vẫn bị từ chối).
    expect(checkUpload(exe)).toEqual({ ok: false, message: "Chỉ nhận ảnh JPEG, PNG hoặc WebP" });
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big.set(jpg);
    expect(checkUpload(big).ok).toBe(false);
    const threeMb = new Uint8Array(3 * 1024 * 1024);
    threeMb.set(png);
    expect(checkUpload(threeMb)).toEqual({ ok: false, message: "Ảnh tối đa 2 MB" });
    expect(checkUpload(new Uint8Array(0)).ok).toBe(false);
    const k1 = randomImageKey("deal", "image/png");
    expect(k1).toMatch(IMAGE_KEY_RE);
    expect(randomImageKey("deal", "image/png")).not.toBe(k1);
  });
});

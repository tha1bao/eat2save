import { describe, expect, it } from "vitest";
import { AppError } from "../../src/lib/data/common";
import { cancelRefundAmount } from "../../src/lib/rules/cancel";
import { isSameOriginRequest } from "../../src/lib/rules/csrf";
import { normalizeDisplayName } from "../../src/lib/rules/profile";
import { LIMITS, normalizedEmail } from "../../src/lib/rules/rateLimit";
import { DEFAULT_SETTINGS as S } from "../../src/lib/rules/settings";
import { firstOrderVoucher, PAID_ORDER_STATUSES } from "../../src/lib/rules/voucher";
import type { z } from "zod";
import { complaintInputSchema, createOrderSchema, dealInputSchema, pickupSchema, storeInputSchema } from "../../src/lib/schemas";
import { errorResponse, readBodyText, readJson } from "../../src/lib/server/http";
import { buildCsp, isDocumentRequest, isLocalHost, withSecurityHeaders } from "../../src/lib/server/headers";

const SELF = "https://eat2save.vn";
const req = (over: Partial<Parameters<typeof isSameOriginRequest>[0]>) =>
  isSameOriginRequest({ method: "POST", origin: SELF, secFetchSite: null, selfOrigin: SELF, ...over });
const is413 = (e: unknown) => e instanceof AppError && e.status === 413;

describe("Chống CSRF (kiểm Origin ở server)", () => {
  it("cho request cùng nguồn và GET/HEAD/OPTIONS", () => {
    expect(req({})).toBe(true);
    expect(req({ method: "GET", origin: "https://evil.example" })).toBe(true);
    expect(req({ method: "OPTIONS", origin: "https://evil.example" })).toBe(true);
    expect(req({ origin: "https://app.eat2save.vn", trustedOrigins: ["https://app.eat2save.vn"] })).toBe(true);
  });

  it("chặn POST/PUT/DELETE từ trang khác, Origin null và Sec-Fetch-Site khác nguồn", () => {
    expect(req({ origin: "https://evil.example" })).toBe(false);
    expect(req({ method: "PUT", origin: "http://eat2save.vn" })).toBe(false); // khác giao thức
    expect(req({ method: "DELETE", origin: "https://sub.eat2save.vn" })).toBe(false); // subdomain khác
    expect(req({ origin: "null" })).toBe(false);
    expect(req({ origin: null, secFetchSite: "cross-site" })).toBe(false);
    expect(req({ origin: null, secFetchSite: "same-site" })).toBe(false);
  });

  it("không có Origin lẫn Sec-Fetch-Site (curl, máy chủ gọi) ⇒ cho qua; same-origin ⇒ cho qua", () => {
    expect(req({ origin: null, secFetchSite: null })).toBe(true);
    expect(req({ origin: null, secFetchSite: "same-origin" })).toBe(true);
  });
});

describe("Header bảo mật", () => {
  it("CSP có nonce, cho ảnh VietQR, cấm nhúng iframe và plugin", () => {
    const csp = buildCsp("abc123", true);
    expect(csp).toContain("script-src 'self' 'nonce-abc123'");
    expect(csp).toContain("https://qr.sepay.vn");
    expect(csp).toContain("connect-src 'self' https://*.goong.io https://tiles.openfreemap.org"); // BR-37: bản đồ Goong / OpenFreeMap
    expect(csp).toContain("worker-src 'self' blob:"); // MapLibre chạy worker từ blob:
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(buildCsp("abc123", false)).not.toContain("upgrade-insecure-requests");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  });

  it("L-09 HSTS chỉ gửi khi chạy https; luôn có nosniff, chống clickjacking, referrer, permissions", () => {
    const html = () => new Response("<p>x</p>", { headers: { "content-type": "text/html; charset=utf-8" } });
    const https = withSecurityHeaders(html(), { https: true, csp: "default-src 'self'" });
    expect(https.headers.get("strict-transport-security")).toBe("max-age=31536000");
    expect(https.headers.get("x-content-type-options")).toBe("nosniff");
    expect(https.headers.get("x-frame-options")).toBe("DENY");
    expect(https.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(https.headers.get("permissions-policy")).toContain("camera=(self)");
    expect(https.headers.get("content-security-policy")).toBe("default-src 'self'");
    const http = withSecurityHeaders(html(), { https: false });
    expect(http.headers.get("strict-transport-security")).toBeNull();
    expect(http.headers.get("content-security-policy")).toBeNull();
  });

  it("CSP chỉ gắn cho phản hồi HTML; giữ nguyên status và body", async () => {
    const json = withSecurityHeaders(Response.json({ ok: 1 }, { status: 201 }), { https: true, csp: "x" });
    expect(json.headers.get("content-security-policy")).toBeNull();
    expect(json.status).toBe(201);
    expect(await json.json()).toEqual({ ok: 1 });
  });

  it("chỉ request điều hướng trang mới cần nonce", () => {
    const r = (path: string, headers: Record<string, string>, method = "GET") =>
      new Request(`${SELF}${path}`, { method, headers });
    expect(isDocumentRequest(r("/", { "sec-fetch-dest": "document" }))).toBe(true);
    expect(isDocumentRequest(r("/deal/1", { accept: "text/html,application/xhtml+xml" }))).toBe(true);
    expect(isDocumentRequest(r("/", { "sec-fetch-dest": "empty", accept: "text/x-component" }))).toBe(false);
    expect(isDocumentRequest(r("/api/orders", { accept: "text/html" }))).toBe(false);
    expect(isDocumentRequest(r("/img/deal/a.png", { "sec-fetch-dest": "document" }))).toBe(false);
    expect(isDocumentRequest(r("/", { accept: "text/html" }, "POST"))).toBe(false);
  });

  it("hộp thư dev (chứa link đặt lại mật khẩu) chỉ mở khi truy cập từ máy local", () => {
    expect(isLocalHost("localhost:5173")).toBe(true);
    expect(isLocalHost("127.0.0.1:8787")).toBe(true);
    expect(isLocalHost("[::1]:5173")).toBe(true);
    expect(isLocalHost("eat2save.vn")).toBe(false);
    expect(isLocalHost("eat2save.workers.dev")).toBe(false);
    expect(isLocalHost("localhost.evil.example")).toBe(false);
    expect(isLocalHost(null)).toBe(false);
  });
});

describe("Giới hạn & kiểm tra đầu vào", () => {
  it("L-07 body JSON quá 64 KB (kể cả không khai Content-Length) ⇒ 413, dừng đọc sớm", async () => {
    const big = new ReadableStream<Uint8Array>({
      start(c) {
        for (let i = 0; i < 100; i++) c.enqueue(new Uint8Array(1024).fill(97));
        c.close();
      },
    });
    const streamed = new Request(`${SELF}/api/orders`, { method: "POST", body: big, duplex: "half" } as RequestInit);
    await expect(readBodyText(streamed)).rejects.toSatisfy(is413);

    const declared = new Request(`${SELF}/api/orders`, {
      method: "POST",
      body: "{}",
      headers: { "content-length": String(10 * 1024 * 1024) },
    });
    await expect(readBodyText(declared)).rejects.toSatisfy(is413);

    const ok = new Request(`${SELF}/api/orders`, { method: "POST", body: JSON.stringify({ ten: "Bánh mì" }) });
    expect(JSON.parse(await readBodyText(ok))).toEqual({ ten: "Bánh mì" });
  });

  it("L-07 số lượng -1, \"abc\", giá 1e9, chuỗi 10.000 ký tự, JSON hỏng ⇒ 400 kèm thông báo tiếng Việt", async () => {
    /** Mã HTTP mà route trả về cho body này (route() dùng đúng readJson + errorResponse). */
    const status = async (body: string, schema: z.ZodType) => {
      try {
        await readJson(new Request(`${SELF}/api/x`, { method: "POST", body }), schema);
        return 200;
      } catch (e) {
        return errorResponse(e).status;
      }
    };
    const dealId = crypto.randomUUID();
    const order = (qty: unknown) => JSON.stringify({ dealId, qty });
    expect(await status(order(1), createOrderSchema)).toBe(200);
    for (const bad of [-1, 0, 4, 1.5, "abc", null]) expect(await status(order(bad), createOrderSchema)).toBe(400);

    const deal = {
      storeId: crypto.randomUUID(),
      kind: "item",
      title: "Bánh mì thịt",
      price: 20000,
      originalPrice: 40000,
      qtyTotal: 5,
      pickupStart: "17:00",
      pickupEnd: "19:00",
    };
    expect(await status(JSON.stringify(deal), dealInputSchema)).toBe(200);
    expect(await status(JSON.stringify({ ...deal, originalPrice: 1e9 }), dealInputSchema)).toBe(400);
    expect(await status(JSON.stringify({ ...deal, price: -5000 }), dealInputSchema)).toBe(400);
    expect(await status(JSON.stringify({ ...deal, title: "a".repeat(10_000) }), dealInputSchema)).toBe(400);
    expect(await status(JSON.stringify({ ...deal, pickupStart: "25:00" }), dealInputSchema)).toBe(400);
    expect(await status("{khong-phai-json", createOrderSchema)).toBe(400);

    const res = errorResponse(createOrderSchema.safeParse({ dealId, qty: -1 }).error);
    expect(await res.json()).toMatchObject({ error: "Tối thiểu 1 suất" });
  });

  it("L-07 thông báo lỗi mặc định của Zod (trường không tự ghi thông báo) bằng tiếng Việt", () => {
    const r = pickupSchema.safeParse({ code: "123456" });
    expect(r.success).toBe(false);
    const msg = r.error!.issues.find((i) => i.path[0] === "storeId")!.message;
    expect(msg).not.toMatch(/invalid|expected|required/i);
    expect(msg).toMatch(/không hợp lệ/);
  });

  it("BR-32 khóa ảnh phải đúng loại: ảnh khiếu nại (chỉ admin xem) không dùng làm ảnh deal/quán", () => {
    const key = (purpose: string) => `${purpose}/${"a".repeat(32)}.png`;
    type Schema = { safeParse: (v: unknown) => { error?: { issues: { path: PropertyKey[] }[] } } };
    const rejects = (schema: Schema, field: string, value: unknown) =>
      schema.safeParse({ [field]: value }).error?.issues.some((i) => i.path[0] === field) ?? false;
    expect(rejects(storeInputSchema, "imageKey", key("complaint"))).toBe(true);
    expect(rejects(storeInputSchema, "imageKey", key("deal"))).toBe(true);
    expect(rejects(storeInputSchema, "imageKey", key("store"))).toBe(false);
    expect(rejects(dealInputSchema, "imageKey", key("complaint"))).toBe(true);
    expect(rejects(dealInputSchema, "imageKey", key("deal"))).toBe(false);
    expect(rejects(complaintInputSchema, "photoKeys", [key("deal")])).toBe(true);
    expect(rejects(complaintInputSchema, "photoKeys", [key("complaint")])).toBe(false);
  });

  it("L-05 giới hạn nhập mã lấy hàng và số email gửi tới cùng một địa chỉ", () => {
    expect(LIMITS.pickup).toEqual({ max: 30, windowMs: 60_000 });
    expect(LIMITS.authEmail).toEqual({ max: 3, windowMs: 15 * 60_000 });
    expect(normalizedEmail({ email: "  Khach@Eat2Save.Local " })).toBe("khach@eat2save.local");
    expect(normalizedEmail({ email: 42 })).toBeNull();
    expect(normalizedEmail({ email: "khong-co-a-cong" })).toBeNull();
    expect(normalizedEmail(null)).toBeNull();
  });

  it("họ tên: khoảng trắng gộp lại, bỏ ký tự vô hình/đảo chiều, tối đa 80 ký tự", () => {
    const RLO = String.fromCharCode(0x202e);
    const ZWSP = String.fromCharCode(0x200b);
    expect(normalizeDisplayName("  Nguyễn   Văn\tA\n")).toBe("Nguyễn Văn A");
    expect(normalizeDisplayName(`Admin${RLO}E2S`)).toBe("AdminE2S");
    expect(normalizeDisplayName(`Bảo ${ZWSP} Ngọc`)).toBe("Bảo Ngọc");
    expect(normalizeDisplayName(`  ${ZWSP} `)).toBeNull();
    expect(normalizeDisplayName(123)).toBeNull();
    expect(Array.from(normalizeDisplayName("ă".repeat(200))!)).toHaveLength(80);
  });
});

describe("Sửa lỗi nghiệp vụ phát hiện khi kiểm thử", () => {
  it("BR-26 đơn bị hủy/hoàn không tính là 'đã có đơn paid' ⇒ trả lại quyền dùng voucher", () => {
    expect(PAID_ORDER_STATUSES).toEqual(["paid", "completed", "no_show"]);
    expect(PAID_ORDER_STATUSES).not.toContain("refund_pending");
    expect(PAID_ORDER_STATUSES).not.toContain("refunded");
    expect(firstOrderVoucher({ hasPaidOrder: false, voucherHeldByOtherOrder: false }, S)).toBe(S.firstOrderVoucher);
  });

  it("BR-34 hủy đơn chuyển dư chỉ hoàn số tiền phải trả (phần dư admin hoàn tay riêng)", () => {
    expect(cancelRefundAmount({ amountDue: 30000, amountReceived: 33000 })).toBe(30000);
    expect(cancelRefundAmount({ amountDue: 30000, amountReceived: 30000 })).toBe(30000);
    expect(cancelRefundAmount({ amountDue: 30000, amountReceived: null })).toBe(30000);
  });
});

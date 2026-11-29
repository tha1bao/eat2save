import { describe, expect, it, vi } from "vitest";
import { schema } from "../../src/db/client";
import { deliverEmail, enqueueEmail, retryPendingEmails } from "../../src/lib/data/outbox";
import { hitRateLimit } from "../../src/lib/data/rateLimit";
import { getSettings, updateSettings } from "../../src/lib/data/settings";
import { logSafe, redact } from "../../src/lib/log";
import { LIMITS } from "../../src/lib/rules/rateLimit";
import { at, makeUser, setupDb } from "../helpers/fixtures";

describe("Hệ thống", () => {
  it("BR-31 gửi email lỗi không ném lỗi ra ngoài, được gửi lại sau", async () => {
    const db = setupDb();
    const id = await enqueueEmail(db, { to: "a@b.vn", subject: "x", html: "<p>x</p>", text: "x" }, at(12));
    const failing = { from: "no-reply@e2s.vn", send: vi.fn().mockRejectedValue(Object.assign(new Error("down"), { code: "E_INTERNAL_SERVER_ERROR" })) };
    await expect(deliverEmail(db, failing, id, at(12))).resolves.toBe(false);
    const row = (await db.select().from(schema.emailOutbox).get())!;
    expect(row).toMatchObject({ status: "pending", attempts: 1 });
    const ok = { from: "no-reply@e2s.vn", send: vi.fn().mockResolvedValue({ messageId: "m1" }) };
    expect(await retryPendingEmails(db, ok, at(12, 5))).toBe(1);
    expect((await db.select().from(schema.emailOutbox).get())!.status).toBe("sent");
  });

  it("L-05 lần thứ 6 trong 1 phút bị chặn, phút sau mở lại", async () => {
    const db = setupDb();
    const t = at(12);
    const results = [];
    for (let i = 0; i < 6; i++) results.push(await hitRateLimit(db, "auth", "1.2.3.4", LIMITS.auth, t + i));
    expect(results).toEqual([true, true, true, true, true, false]);
    expect(await hitRateLimit(db, "auth", "5.6.7.8", LIMITS.auth, t)).toBe(true);
    expect(await hitRateLimit(db, "auth", "1.2.3.4", LIMITS.auth, t + 61_000)).toBe(true);
  });

  it("L-13 logSafe che email, SĐT, STK, mã lấy hàng", () => {
    expect(redact({ email: "a@b.vn", phone: "0912345678" })).toEqual({ email: "a***@b.vn", phone: "091****678" });
    expect(redact({ bankAccount: "0011223344", pickupCode: "ABC234" })).toEqual({ bankAccount: "001****344", pickupCode: "[đã che]" });
    expect(redact("liên hệ nguyenvana@gmail.com hoặc 0987654321")).toBe("liên hệ n***@gmail.com hoặc 098****321");
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    logSafe("đơn mới", { email: "khach@test.vn" });
    expect(spy.mock.calls[0]![0]).not.toContain("khach@test.vn");
    spy.mockRestore();
  });

  it("L-07 cấu hình admin validate bằng Zod; khách không sửa được", async () => {
    const db = setupDb();
    const admin = await makeUser(db, "admin");
    const customer = await makeUser(db);
    await expect(updateSettings(db, admin, { commissionBps: "abc" }, at(12))).rejects.toThrow();
    await expect(updateSettings(db, customer, { commissionBps: 1000 }, at(12))).rejects.toThrow();
    const s = await updateSettings(db, admin, { commissionBps: 1200, payoutCycle: "daily" }, at(12));
    expect(s.commissionBps).toBe(1200);
    expect((await getSettings(db)).payoutCycle).toBe("daily");
  });
});

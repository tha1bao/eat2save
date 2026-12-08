import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { schema, type Db } from "../../src/db/client";
import { deliverEmail, enqueueEmail, expireStaleEmails, retryPendingEmails, type EmailMessage, type Mailer } from "../../src/lib/data/outbox";
import { orderPaid } from "../../src/lib/email/templates";
import { STALE_EMAIL_ERROR } from "../../src/lib/rules/email";
import { HOUR } from "../../src/lib/rules/time";
import { at, setupDb } from "../helpers/fixtures";

const msg = (subject: string, expiresAt?: number): EmailMessage => ({ to: "khach@test.vn", subject, html: `<p>${subject}</p>`, text: subject, expiresAt });

function mailer(from: string | null) {
  const send = vi.fn(async (_m: EmailMessage & { from: string }) => ({ messageId: "m1" }));
  return { from, send } satisfies Mailer;
}

const row = async (db: Db, id: string) => (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.id, id)).get())!;

describe("Outbox – thư quá hạn", () => {
  it("BR-42 ngày cấu hình domain: thư cũ không bị gửi dồn, chỉ gửi thư còn hạn", async () => {
    const db = setupDb();
    const now = at(12);
    // Bản deploy chưa có domain: mọi thư nằm pending.
    const twoDays = await enqueueEmail(db, msg("Đơn hôm kia"), now - 48 * HOUR);
    const oneDay = await enqueueEmail(db, msg("Đúng 24 giờ trước"), now - 24 * HOUR);
    const reminder = await enqueueEmail(db, msg("Nhắc giờ lấy", at(11)), at(10, 30)); // giờ bắt đầu lấy 11:00 đã qua
    const approved = await enqueueEmail(db, msg("Quán được duyệt"), now - 23 * HOUR);
    const paid = await enqueueEmail(db, msg("Đã thanh toán", at(20, 30)), at(9)); // khung lấy tối nay, còn hạn
    expect((await row(db, reminder)).expiresAt).toBe(at(11));

    const m = mailer("no-reply@e2s.vn");
    expect(await retryPendingEmails(db, m, now)).toBe(2);
    expect(m.send.mock.calls.map(([x]) => x.subject)).toEqual(["Quán được duyệt", "Đã thanh toán"]);
    for (const id of [approved, paid]) expect(await row(db, id)).toMatchObject({ status: "sent", attempts: 1 });
    for (const id of [twoDays, oneDay, reminder])
      expect(await row(db, id)).toMatchObject({ status: "failed", lastError: STALE_EMAIL_ERROR, attempts: 0, sentAt: null });
  });

  it("BR-42 chưa có domain: cron vẫn bỏ thư quá hạn, thư còn hạn giữ pending", async () => {
    const db = setupDb();
    const now = at(12);
    const old = await enqueueEmail(db, msg("Cũ"), now - 25 * HOUR);
    const fresh = await enqueueEmail(db, msg("Mới"), now - HOUR);
    const m = mailer(null);
    expect(await retryPendingEmails(db, m, now)).toBe(0);
    expect(m.send).not.toHaveBeenCalled();
    expect(await row(db, old)).toMatchObject({ status: "failed", lastError: STALE_EMAIL_ERROR });
    expect(await row(db, fresh)).toMatchObject({ status: "pending", lastError: null });
  });

  it("BR-42 deliverEmail không gửi thư đã tới hạn riêng; thư đã gửi giữ nguyên", async () => {
    const db = setupDb();
    const id = await enqueueEmail(db, msg("Nhắc giờ lấy", at(18)), at(17, 30));
    const m = mailer("no-reply@e2s.vn");
    expect(await deliverEmail(db, m, id, at(18))).toBe(false);
    expect(m.send).not.toHaveBeenCalled();
    expect(await row(db, id)).toMatchObject({ status: "failed", lastError: STALE_EMAIL_ERROR, attempts: 0 });

    const sent = await enqueueEmail(db, msg("Đã gửi"), at(9));
    expect(await deliverEmail(db, m, sent, at(9))).toBe(true);
    expect(await expireStaleEmails(db, at(9) + 48 * HOUR)).toBe(0);
    expect(await row(db, sent)).toMatchObject({ status: "sent", lastError: null });
  });

  it("BR-42 thư quá hạn bị bỏ hàng loạt trước, không chặn thư mới khỏi lượt gửi 25 thư", async () => {
    const db = setupDb();
    const now = at(12);
    for (let i = 0; i < 30; i++) await enqueueEmail(db, msg(`Cũ ${i}`), now - 30 * HOUR + i);
    const fresh = await enqueueEmail(db, msg("Mới"), now - HOUR);
    const m = mailer("no-reply@e2s.vn");
    expect(await retryPendingEmails(db, m, now, 25)).toBe(1);
    expect(m.send).toHaveBeenCalledTimes(1);
    expect((await row(db, fresh)).status).toBe("sent");
    const failed = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.status, "failed")).all();
    expect(failed).toHaveLength(30);
  });
});

describe("Outbox – log", () => {
  it("L-13 thư chưa gửi được (chưa có domain) không ghi mã lấy hàng, email khách vào log", async () => {
    const db = setupDb();
    const order = { storeName: "Quán A", storeAddress: "Hòa Lạc", dealTitle: "Combo S", qty: 1, amount: 25000, pickupStart: at(18), pickupEnd: at(20), pickupCode: "ABC234", url: "http://localhost:5173/don-hang/1" };
    const id = await enqueueEmail(db, orderPaid("khach@test.vn", order), at(12)); // tiêu đề có mã lấy hàng
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    try {
      expect(await deliverEmail(db, mailer(null), id, at(12))).toBe(false);
      const lines = spy.mock.calls.map((c) => String(c[0]));
      expect(lines.some((l) => l.includes("giữ trong outbox"))).toBe(true);
      for (const l of lines) {
        expect(l).not.toContain("ABC234");
        expect(l).not.toContain("khach@test.vn");
      }
    } finally {
      spy.mockRestore();
    }
  });
});

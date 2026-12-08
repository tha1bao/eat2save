// Worker entry: dùng handler fetch của vinext + thêm scheduled() cho Cron Trigger.
import appHandler from "vinext/server/app-router-entry";
import { createDb } from "../src/db/client";
import { closeOverdueDeals } from "../src/lib/data/deals";
import { purgeOldViews } from "../src/lib/data/discovery";
import { claimReminders, sweepExpiredOrders, sweepNoShows } from "../src/lib/data/orders";
import { retryPendingEmails } from "../src/lib/data/outbox";
import { expireStalePoints } from "../src/lib/data/points";
import { purgeRateLimits } from "../src/lib/data/rateLimit";
import { getSettings } from "../src/lib/data/settings";
import { pickupReminder } from "../src/lib/email/templates";
import { logSafe } from "../src/lib/log";
import { appUrl, getMailer, sendEmail } from "../src/lib/server/context";
import { buildCsp, isDocumentRequest, newNonce, withSecurityHeaders } from "../src/lib/server/headers";

type Handler = { fetch: (req: Request, env: Env, ctx: ExecutionContext) => Promise<Response> };

async function everyFiveMinutes(env: Env, now: number) {
  const db = createDb(env.DB);
  const expired = await sweepExpiredOrders(db, now); // BR-13
  const noShow = await sweepNoShows(db, now); // BR-19
  const closed = await closeOverdueDeals(db, now); // BR-09
  const reminders = await claimReminders(db, now);
  for (const r of reminders) {
    await sendEmail(
      db,
      pickupReminder(r.email, {
        storeName: r.store.name,
        storeAddress: r.store.address,
        dealTitle: r.deal.title,
        qty: r.order.qty,
        amount: r.order.amountDue,
        pickupStart: r.deal.pickupStart,
        pickupEnd: r.deal.pickupEnd,
        url: appUrl(`/don-hang/${r.order.id}`),
      }),
    );
  }
  const resent = await retryPendingEmails(db, getMailer(), now); // BR-31
  await purgeRateLimits(db, now);
  logSafe("cron 5 phút", { expired, noShow, closed, reminders: reminders.length, resent });
}

async function daily(env: Env, now: number) {
  const db = createDb(env.DB);
  const n = await expireStalePoints(db, now, await getSettings(db)); // BR-27
  const views = await purgeOldViews(db, now); // BR-38: lịch sử xem giữ tối đa 90 ngày
  logSafe("cron hằng ngày", { pointsExpired: n, viewsPurged: views });
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext) {
    const https = new URL(req.url).protocol === "https:";
    let csp: string | undefined;
    // CSP có nonce chỉ bật ở bản build (dev server của Vite tự chèn script nội tuyến không có nonce).
    if (!import.meta.env.DEV && isDocumentRequest(req)) {
      csp = buildCsp(newNonce(), https);
      const headers = new Headers(req.headers);
      headers.set("content-security-policy", csp); // vinext đọc nonce từ đây để gắn vào <script>
      req = new Request(req, { headers });
    }
    const res = await (appHandler as unknown as Handler).fetch(req, env, ctx);
    return withSecurityHeaders(res, { https, csp });
  },
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    const now = Date.now();
    const job = controller.cron === "0 17 * * *" ? daily(env, now) : everyFiveMinutes(env, now);
    ctx.waitUntil(job.catch((e) => logSafe("cron lỗi", e, "error")));
  },
} satisfies ExportedHandler<Env>;

import { z } from "zod";
import type { Db } from "../../db/client";
import { AppError, type Actor } from "../data/common";
import { hitRateLimit } from "../data/rateLimit";
import { getSettings } from "../data/settings";
import type { LimitRule } from "../rules/rateLimit";
import { isSameOriginRequest } from "../rules/csrf";
import type { Settings } from "../rules/settings";
import { getActor } from "./auth";
import { getDb, getEnv } from "./context";
import { errorResponse } from "./http";

export { errorResponse, json, readJson } from "./http";

// L-07: thông báo lỗi mặc định của Zod bằng tiếng Việt (thông báo tự viết trong schema vẫn được ưu tiên).
z.config(z.locales.vi());

export type Ctx = { req: Request; db: Db; actor: Actor | null; now: number; settings: () => Promise<Settings> };

export const uuidParam = z.string().uuid("Mã không hợp lệ");

/** Origin được tin ngoài origin của chính request (APP_URL). */
function trustedOrigins(): string[] {
  try {
    return [new URL(String(getEnv().APP_URL)).origin];
  } catch {
    return [];
  }
}

/** Chặn request ghi dữ liệu gửi từ trang web khác (CSRF). */
export function assertSameOrigin(req: Request): void {
  const ok = isSameOriginRequest({
    method: req.method,
    origin: req.headers.get("origin"),
    secFetchSite: req.headers.get("sec-fetch-site"),
    selfOrigin: new URL(req.url).origin,
    trustedOrigins: trustedOrigins(),
  });
  if (!ok) throw new AppError(403, "Yêu cầu không hợp lệ (sai nguồn gửi)", "bad_origin");
}

/** Bọc route handler: chặn CSRF, lấy actor ở server, bắt lỗi, trả JSON. */
export function route<P = Record<string, string>>(fn: (ctx: Ctx, params: P) => Promise<Response>) {
  return async (req: Request, context?: { params?: Promise<P> | P }) => {
    try {
      assertSameOrigin(req);
      const db = getDb();
      const actor = await getActor(req.headers);
      let cached: Settings | null = null;
      const ctx: Ctx = { req, db, actor, now: Date.now(), settings: async () => (cached ??= await getSettings(db)) };
      const params = ((await context?.params) ?? {}) as P;
      return await fn(ctx, params);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export async function enforceLimit(db: Db, bucket: string, id: string, rule: LimitRule, now: number) {
  if (!(await hitRateLimit(db, bucket, id, rule, now))) {
    throw new AppError(429, "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút", "rate_limited");
  }
}

import { z } from "zod";
import type { Db } from "../../db/client";
import { AppError, type Actor } from "../data/common";
import { hitRateLimit } from "../data/rateLimit";
import { getSettings } from "../data/settings";
import { logSafe } from "../log";
import type { LimitRule } from "../rules/rateLimit";
import type { Settings } from "../rules/settings";
import { getActor } from "./auth";
import { getDb } from "./context";

export type Ctx = { req: Request; db: Db; actor: Actor | null; now: number; settings: () => Promise<Settings> };

const MAX_JSON_BYTES = 64 * 1024;

export function json(data: unknown, status = 200, headers?: HeadersInit): Response {
  return Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });
}

export function errorResponse(e: unknown): Response {
  if (e instanceof AppError) return json({ error: e.message, code: e.code }, e.status);
  if (e instanceof z.ZodError) {
    const first = e.issues[0];
    return json({ error: first?.message ?? "Dữ liệu không hợp lệ", issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, 400);
  }
  logSafe("api: lỗi không xác định", e, "error");
  return json({ error: "Đã có lỗi xảy ra, vui lòng thử lại" }, 500);
}

/** Đọc + validate JSON body bằng Zod (L-07). */
export async function readJson<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > MAX_JSON_BYTES) throw new AppError(413, "Dữ liệu gửi lên quá lớn");
  const text = await req.text();
  if (text.length > MAX_JSON_BYTES) throw new AppError(413, "Dữ liệu gửi lên quá lớn");
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    throw new AppError(400, "Dữ liệu không phải JSON hợp lệ");
  }
  return schema.parse(body);
}

export const uuidParam = z.string().uuid("Mã không hợp lệ");

/** Bọc route handler: lấy actor ở server, bắt lỗi, trả JSON. */
export function route<P = Record<string, string>>(fn: (ctx: Ctx, params: P) => Promise<Response>) {
  return async (req: Request, context?: { params?: Promise<P> | P }) => {
    try {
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

// Tiện ích HTTP cho API: trả JSON, đổi lỗi thành mã HTTP, đọc + validate body (L-07).
// Module thuần (không phụ thuộc binding Workers) nên test được bằng Vitest; api.ts dùng lại.
import { z } from "zod";
import { AppError } from "../data/common";
import { logSafe } from "../log";

/** Body JSON tối đa 64 KB – đủ cho mọi form của app, chặn gửi dữ liệu khổng lồ. */
export const MAX_JSON_BYTES = 64 * 1024;

export function json(data: unknown, status = 200, headers?: HeadersInit): Response {
  return Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });
}

/** AppError ⇒ mã của nó; lỗi Zod ⇒ 400 kèm thông báo; lỗi khác ⇒ 500 (không lộ chi tiết, chỉ ghi log đã che). */
export function errorResponse(e: unknown): Response {
  if (e instanceof AppError) return json({ error: e.message, code: e.code }, e.status);
  if (e instanceof z.ZodError) {
    const first = e.issues[0];
    return json({ error: first?.message ?? "Dữ liệu không hợp lệ", issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, 400);
  }
  logSafe("api: lỗi không xác định", e, "error");
  return json({ error: "Đã có lỗi xảy ra, vui lòng thử lại" }, 500);
}

/** Đọc body tối đa `max` byte; dừng đọc ngay khi vượt (không nạp cả body lớn vào bộ nhớ). */
export async function readBodyText(req: Request, max = MAX_JSON_BYTES): Promise<string> {
  const tooLarge = () => new AppError(413, "Dữ liệu gửi lên quá lớn");
  if (Number(req.headers.get("content-length") ?? "0") > max) throw tooLarge();
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => {});
      throw tooLarge();
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

/** Đọc + validate JSON body bằng Zod (L-07). Sai ⇒ ném lỗi, `errorResponse` đổi thành 400/413. */
export async function readJson<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const text = await readBodyText(req);
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    throw new AppError(400, "Dữ liệu không phải JSON hợp lệ");
  }
  return schema.parse(body);
}

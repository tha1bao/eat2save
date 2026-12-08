import { AppError, requireActor } from "@/src/lib/data/common";
import { LIMITS } from "@/src/lib/rules/rateLimit";
import { checkUpload, MAX_UPLOAD_BYTES, randomImageKey } from "@/src/lib/rules/upload";
import { enforceLimit, json, route } from "@/src/lib/server/api";
import { getEnv } from "@/src/lib/server/context";

// BR-32 / L-12: chỉ JPEG/PNG/WebP ≤ 2 MB, kiểm theo nội dung; tên file do server sinh.
// L-05: 20 lần/giờ/người.
export const POST = route(async ({ req, db, actor, now }) => {
  const a = requireActor(actor);
  const purpose = new URL(req.url).searchParams.get("purpose");
  if (purpose !== "deal" && purpose !== "store" && purpose !== "complaint") throw new AppError(400, "Loại ảnh không hợp lệ");
  if (purpose !== "complaint" && a.role !== "merchant") throw new AppError(403, "Bạn không có quyền tải ảnh này");
  // Bắt buộc có Content-Length (trình duyệt luôn gửi) để không phải đọc cả body lớn rồi mới biết quá cỡ.
  const len = Number(req.headers.get("content-length") ?? Number.NaN);
  if (!Number.isFinite(len)) throw new AppError(411, "Thiếu độ dài dữ liệu ảnh");
  if (len > MAX_UPLOAD_BYTES + 64 * 1024) throw new AppError(413, "Ảnh tối đa 2 MB");
  await enforceLimit(db, "upload", a.id, LIMITS.upload, now);

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") throw new AppError(400, "Chưa chọn ảnh");
  if (file.size > MAX_UPLOAD_BYTES) throw new AppError(400, "Ảnh tối đa 2 MB");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkUpload(bytes);
  if (!check.ok) throw new AppError(400, check.message);
  const key = randomImageKey(purpose, check.type);
  await getEnv().IMAGES.put(key, bytes, { httpMetadata: { contentType: check.type }, customMetadata: { uploader: a.id } });
  return json({ key }, 201);
});

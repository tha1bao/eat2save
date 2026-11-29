export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export type ImageType = "image/jpeg" | "image/png" | "image/webp";

/** BR-32: nhận diện ảnh theo nội dung (magic bytes), không theo đuôi file. */
export function detectImageType(bytes: Uint8Array): ImageType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 8 && png.every((v, i) => bytes[i] === v)) return "image/png";
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  )
    return "image/webp";
  return null;
}

export type UploadCheck = { ok: true; type: ImageType } | { ok: false; message: string };

/** BR-32: JPEG/PNG/WebP, ≤ 2 MB. */
export function checkUpload(bytes: Uint8Array): UploadCheck {
  if (bytes.length === 0) return { ok: false, message: "File rỗng" };
  if (bytes.length > MAX_UPLOAD_BYTES) return { ok: false, message: "Ảnh tối đa 2 MB" };
  const type = detectImageType(bytes);
  if (!type) return { ok: false, message: "Chỉ nhận ảnh JPEG, PNG hoặc WebP" };
  return { ok: true, type };
}

const EXT: Record<ImageType, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** BR-32: tên file trong R2 do server sinh ngẫu nhiên. */
export function randomImageKey(prefix: "deal" | "store" | "complaint", type: ImageType): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  const id = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${prefix}/${id}.${EXT[type]}`;
}

export const IMAGE_KEY_RE = /^(deal|store|complaint)\/[0-9a-f]{32}\.(jpg|png|webp)$/;

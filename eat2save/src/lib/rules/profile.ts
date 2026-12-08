export const MAX_NAME_LENGTH = 80;

// Ký tự điều khiển (C0, C1), ký tự vô hình (zero-width, word joiner, BOM) và ký tự điều khiển chiều văn bản
// (LRE…RLO, LRI…PDI) – hay bị dùng để giả mạo tên hiển thị. Ghi bằng mã số để mã nguồn không chứa ký tự vô hình.
const UNSAFE_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0x0000, 0x001f],
  [0x007f, 0x009f],
  [0x200b, 0x200f],
  [0x202a, 0x202e],
  [0x2060, 0x2064],
  [0x2066, 0x2069],
  [0xfeff, 0xfeff],
];

function isUnsafeChar(ch: string): boolean {
  const cp = ch.codePointAt(0)!;
  return UNSAFE_RANGES.some(([from, to]) => cp >= from && cp <= to);
}

/**
 * Họ tên hiển thị: khoảng trắng (kể cả tab, xuống dòng) thành một dấu cách, bỏ ký tự điều khiển/vô hình,
 * tối đa 80 ký tự. Rỗng ⇒ null.
 */
export function normalizeDisplayName(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const clean = Array.from(name.replace(/\s+/g, " "))
    .filter((ch) => !isUnsafeChar(ch))
    .join("")
    .replace(/ {2,}/g, " ")
    .trim();
  if (!clean) return null;
  return Array.from(clean).slice(0, MAX_NAME_LENGTH).join("").trim();
}

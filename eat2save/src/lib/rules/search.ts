// BR-36: tìm kiếm không phân biệt hoa/thường và dấu tiếng Việt, khớp theo đầu từ.

export const MAX_QUERY_LENGTH = 60;
const MAX_TOKENS = 8;

/** Bỏ dấu tiếng Việt (đ ⇒ d) và chuyển chữ thường: "Bánh Mì Đường" ⇒ "banh mi duong". */
export function foldVi(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d").toLowerCase();
}

/** Tách thành các từ chỉ gồm a-z, 0-9 sau khi bỏ dấu; ký tự đặc biệt là dấu ngăn cách. */
export function words(s: string): string[] {
  return foldVi(s)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export type Matcher = (...fields: (string | null | undefined)[]) => boolean;

/**
 * Bộ so khớp cho một từ khóa: mọi từ trong từ khóa phải là đầu của một từ nào đó trong các trường.
 * Trả `null` khi từ khóa rỗng (không lọc). Từ khóa chỉ toàn ký tự đặc biệt ⇒ không khớp gì.
 */
export function makeMatcher(q: string | null | undefined): Matcher | null {
  const raw = (q ?? "").trim().slice(0, MAX_QUERY_LENGTH);
  if (!raw) return null;
  const tokens = [...new Set(words(raw))].slice(0, MAX_TOKENS);
  if (tokens.length === 0) return () => false;
  return (...fields) => {
    const ws = fields.flatMap((f) => (f ? words(f) : []));
    return tokens.every((t) => ws.some((w) => w.startsWith(t)));
  };
}

/** Lọc danh sách theo từ khóa, giữ nguyên thứ tự. */
export function filterByQuery<T>(items: T[], q: string | null | undefined, fields: (item: T) => (string | null | undefined)[]): T[] {
  const match = makeMatcher(q);
  return match ? items.filter((it) => match(...fields(it))) : items;
}

export type StoreSearchDoc = { name: string; address: string; description: string; dealText: string; openDeals: number };

/**
 * BR-36: tìm quán theo tên, địa chỉ, mô tả, tên deal/món của deal đang mở.
 * Thứ tự: khớp trên tên quán trước, rồi quán đang có deal, rồi theo tên (bảng chữ cái tiếng Việt).
 */
export function searchStores<T extends StoreSearchDoc>(stores: T[], q: string | null | undefined): T[] {
  const match = makeMatcher(q);
  const list = match ? stores.filter((s) => match(s.name, s.address, s.description, s.dealText)) : [...stores];
  const nameHit = (s: T) => (match && match(s.name) ? 1 : 0);
  return list.sort(
    (a, b) => nameHit(b) - nameHit(a) || Number(b.openDeals > 0) - Number(a.openDeals > 0) || a.name.localeCompare(b.name, "vi"),
  );
}

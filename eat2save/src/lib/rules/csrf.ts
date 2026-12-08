// Chống CSRF cho API ghi dữ liệu (cookie SameSite=Lax là lớp 1, đây là lớp 2).
// Dev server của vinext có kiểm Origin riêng nhưng bản production thì không, nên phải tự kiểm.

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export type OriginCheckInput = {
  method: string;
  /** Header Origin (null nếu không có). */
  origin: string | null;
  /** Header Sec-Fetch-Site (null nếu không có). */
  secFetchSite: string | null;
  /** Origin của chính request, vd `https://eat2save.vn`. */
  selfOrigin: string;
  /** Origin khác được tin (APP_URL). */
  trustedOrigins?: string[];
};

/**
 * true nếu request được phép chạy:
 * - GET/HEAD/OPTIONS luôn được (không ghi dữ liệu);
 * - có Origin ⇒ phải trùng origin của trang hoặc APP_URL;
 * - không có Origin nhưng có Sec-Fetch-Site ⇒ phải là `same-origin`;
 * - không có cả hai ⇒ không phải trình duyệt (curl, máy chủ) nên không mang được cookie của người khác ⇒ cho qua.
 */
export function isSameOriginRequest(i: OriginCheckInput): boolean {
  if (SAFE_METHODS.has(i.method.toUpperCase())) return true;
  if (i.origin !== null) {
    if (i.origin === "null") return false;
    return i.origin === i.selfOrigin || (i.trustedOrigins ?? []).includes(i.origin);
  }
  if (i.secFetchSite !== null) return i.secFetchSite === "same-origin";
  return true;
}

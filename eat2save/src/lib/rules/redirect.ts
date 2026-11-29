/** Redirect sau đăng nhập chỉ cho đường dẫn nội bộ bắt đầu bằng "/" (không phải "//" hay "/\"). */
export function safeRedirect(target: unknown, fallback = "/"): string {
  if (typeof target !== "string" || target.length === 0 || target.length > 512) return fallback;
  if (!target.startsWith("/")) return fallback;
  if (target.startsWith("//") || target.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\\]/.test(target)) return fallback;
  return target;
}

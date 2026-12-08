// Header bảo mật gắn cho mọi phản hồi ở worker/index.ts.
// CSP dùng nonce theo từng request: vinext đọc nonce từ header `content-security-policy` của request
// và gắn vào các thẻ <script> nội tuyến của nó (giống cơ chế nonce của Next.js).

/** Nonce ngẫu nhiên 128 bit (base64) cho CSP. */
export function newNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

/** Chỉ cho chạy script cùng nguồn hoặc có nonce; cấm nhúng trang vào iframe; cấm plugin/base lạ. */
export function buildCsp(nonce: string, https: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    // React dùng thuộc tính style nội tuyến; CSS không chạy được mã nên giữ 'unsafe-inline' cho style.
    "style-src 'self' 'unsafe-inline'",
    // qr.sepay.vn: ảnh mã VietQR ở trang thanh toán (src/lib/rules/webhook.ts → vietQrUrl).
    "img-src 'self' data: blob: https://qr.sepay.vn",
    "font-src 'self' data:",
    // Bản đồ trang /ban-do (MapLibre tải style, tile, sprite, font bằng fetch): *.goong.io khi có Map Key Goong,
    // tiles.openfreemap.org khi chưa có (BR-37).
    "connect-src 'self' https://*.goong.io https://tiles.openfreemap.org",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/** Host của request là máy local (localhost / 127.0.0.1 / ::1), bỏ phần cổng. */
export function isLocalHost(host: string | null | undefined): boolean {
  if (!host) return false;
  const name = host.trim().toLowerCase().replace(/:\d+$/, "");
  return name === "localhost" || name === "127.0.0.1" || name === "[::1]" || name.endsWith(".localhost");
}

/** Request điều hướng trang (cần render HTML) – chỉ những request này mới cần nonce. */
export function isDocumentRequest(req: Request): boolean {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  const path = new URL(req.url).pathname;
  if (path.startsWith("/api/") || path.startsWith("/img/")) return false;
  const dest = req.headers.get("sec-fetch-dest");
  if (dest) return dest === "document";
  return (req.headers.get("accept") ?? "").includes("text/html");
}

/** Gắn header bảo mật. `csp` chỉ truyền khi request đã được gắn nonce (xem worker/index.ts). */
export function withSecurityHeaders(res: Response, opts: { https: boolean; csp?: string }): Response {
  // Không đụng tới phản hồi nâng cấp WebSocket.
  if (res.status === 101 || (res as Response & { webSocket?: unknown }).webSocket) return res;
  const out = new Response(res.body, res);
  const h = out.headers;
  h.set("x-content-type-options", "nosniff");
  h.set("referrer-policy", "strict-origin-when-cross-origin");
  h.set("x-frame-options", "DENY");
  // Camera cho trang quét mã của quán, vị trí cho sắp xếp theo khoảng cách; còn lại tắt.
  h.set("permissions-policy", "camera=(self), geolocation=(self), microphone=(), payment=(), usb=()");
  h.set("cross-origin-opener-policy", "same-origin");
  if (opts.https) h.set("strict-transport-security", "max-age=31536000");
  if (opts.csp && (h.get("content-type") ?? "").includes("text/html")) h.set("content-security-policy", opts.csp);
  return out;
}

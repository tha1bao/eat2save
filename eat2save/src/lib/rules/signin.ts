// BR-41: cách đăng nhập nào được mở, và thông báo lỗi đăng nhập Google bằng tiếng Việt.

/** APP_URL trỏ về chính máy đang chạy (localhost, 127.0.0.1, [::1], *.localhost) – tức đang chạy local. */
export function isLocalAppUrl(appUrl: string | null | undefined): boolean {
  if (!appUrl) return false;
  try {
    const u = new URL(appUrl);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    return h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h.endsWith(".localhost");
  } catch {
    return false;
  }
}

/**
 * BR-41: đăng ký / đăng nhập / quên mật khẩu bằng email + mật khẩu chỉ mở khi gửi được thư:
 * đã cấu hình domain gửi (EMAIL_FROM_DOMAIN), hoặc đang chạy local (thư xem ở /dev/mailbox).
 * Chưa gửi được thư mà vẫn mở thì tài khoản email mới kẹt ở bước xác minh, và còn chặn luôn việc
 * đăng nhập Google bằng cùng địa chỉ đó (Better Auth không liên kết vào tài khoản chưa xác minh).
 */
export function emailPasswordEnabled(cfg: { emailFromDomain: string | null | undefined; appUrl: string | null | undefined }): boolean {
  if (String(cfg.emailFromDomain ?? "").trim()) return true;
  return isLocalAppUrl(cfg.appUrl);
}

const GOOGLE_GENERIC_ERROR = "Đăng nhập Google không thành công, vui lòng thử lại.";
const GOOGLE_RESTART = "Phiên đăng nhập Google đã hết hạn hoặc bị gián đoạn. Vui lòng bấm đăng nhập lại (dùng cùng một trình duyệt).";

/**
 * Better Auth quay về trang đăng nhập với `?error=<mã>` khi đăng nhập Google lỗi.
 * Chỉ dịch các mã đã biết; mã lạ ⇒ câu chung (không bao giờ hiện nguyên văn chuỗi trên URL).
 */
export function googleSignInError(code: string | null | undefined, emailLoginOpen: boolean): string | null {
  if (!code) return null;
  switch (code) {
    case "account_not_linked":
      return emailLoginOpen
        ? "Email Google này đã được đăng ký bằng mật khẩu nhưng chưa xác minh. Hãy bấm liên kết trong email xác minh (đăng nhập bằng mật khẩu để được gửi lại), xong rồi đăng nhập Google."
        : "Email Google này trùng với một tài khoản cũ chưa xác minh. Vui lòng liên hệ E2S để được hỗ trợ.";
    case "access_denied":
      return "Bạn đã hủy đăng nhập Google.";
    case "email_not_found":
      return "Tài khoản Google này không cho biết email. Hãy dùng tài khoản Google khác.";
    case "state_mismatch":
    case "state_not_found":
    case "please_restart_the_process":
    case "invalid_callback_request":
    case "no_code":
      return GOOGLE_RESTART;
    default:
      return GOOGLE_GENERIC_ERROR;
  }
}

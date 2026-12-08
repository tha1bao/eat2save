"use client";

import { useState } from "react";
import { authClient } from "./auth-client";
import { Alert } from "./form";

/** Logo chữ G nhiều màu theo mẫu nút "Sign in with Google" của Google (chỉ trang trí). */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" className="size-5 shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * Nút đăng nhập / đăng ký bằng Google. `errorCallbackURL`: trang quay về khi Google báo lỗi
 * (Better Auth gắn thêm `?error=<mã>`; trang đó dịch mã bằng googleSignInError – BR-41).
 */
export function GoogleButton({
  label,
  callbackURL,
  errorCallbackURL,
  beforeStart,
}: {
  label: string;
  callbackURL: string;
  errorCallbackURL: string;
  beforeStart?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setBusy(true);
    setError("");
    beforeStart?.();
    const { error } = await authClient.signIn.social({ provider: "google", callbackURL, errorCallbackURL });
    // Thành công thì trình duyệt đang chuyển sang trang Google ⇒ giữ nguyên trạng thái "đang mở".
    if (error) {
      setBusy(false);
      setError(error.status === 429 ? "Bạn thử quá nhiều lần, vui lòng đợi 1 phút" : "Không mở được trang đăng nhập Google, vui lòng thử lại.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={start}
        disabled={busy}
        className="inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-gray-500 bg-white px-4 py-2 font-semibold text-gray-900 shadow-sm hover:bg-gray-50 disabled:text-gray-700"
      >
        <GoogleLogo />
        {busy ? "Đang mở Google…" : label}
      </button>
      <Alert kind="error">{error}</Alert>
    </>
  );
}

/** Đường kẻ "hoặc" giữa nút Google và form email. */
export function OrDivider({ children = "hoặc" }: { children?: string }) {
  return (
    <div className="my-4 flex items-center gap-3 text-sm text-gray-700">
      <span aria-hidden="true" className="h-px flex-1 bg-gray-300" />
      {children}
      <span aria-hidden="true" className="h-px flex-1 bg-gray-300" />
    </div>
  );
}

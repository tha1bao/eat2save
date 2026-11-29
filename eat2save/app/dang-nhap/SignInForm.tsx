"use client";

import { useState } from "react";
import { authClient } from "@/src/components/auth-client";
import { Alert, Button, Field } from "@/src/components/form";

export function SignInForm({ next, google }: { next: string; google: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await authClient.signIn.email({ email, password });
    setBusy(false);
    if (error) {
      setError(
        error.status === 429
          ? "Bạn thử quá nhiều lần, vui lòng đợi 1 phút"
          : error.status === 403
            ? "Email chưa được xác minh. Chúng tôi vừa gửi lại email xác minh, hãy kiểm tra hộp thư."
            : "Email hoặc mật khẩu không đúng",
      );
      return;
    }
    // next đã được kiểm ở server (chỉ đường dẫn nội bộ).
    window.location.href = next === "/" ? "/dang-nhap" : next;
  }

  return (
    <>
      <form onSubmit={submit} noValidate={false}>
        <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Mật khẩu" type="password" autoComplete="current-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        <Alert kind="error">{error}</Alert>
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Đang đăng nhập…" : "Đăng nhập"}
        </Button>
      </form>
      {google && (
        <Button
          type="button"
          variant="secondary"
          className="mt-3 w-full"
          onClick={() => authClient.signIn.social({ provider: "google", callbackURL: next })}
        >
          Đăng nhập bằng Google
        </Button>
      )}
    </>
  );
}

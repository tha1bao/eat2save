"use client";

import { useState } from "react";
import { authClient } from "@/src/components/auth-client";
import { Alert, Button, Field } from "@/src/components/form";

export function SignUpForm({ next, google, referral, devMailbox }: { next: string; google: boolean; referral: string; devMailbox: boolean }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ref, setRef] = useState(referral);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    if (ref.trim()) sessionStorage.setItem("e2s_ref", ref.trim().toUpperCase());
    const callbackURL = ref.trim() ? `/tai-khoan?ref=${encodeURIComponent(ref.trim().toUpperCase())}` : next;
    const { error } = await authClient.signUp.email({ name, email, password, callbackURL });
    setBusy(false);
    if (error) {
      setError(error.status === 429 ? "Bạn thử quá nhiều lần, vui lòng đợi 1 phút" : (error.message ?? "Không tạo được tài khoản"));
      return;
    }
    setDone(true);
  }

  if (done)
    return (
      <Alert kind="success">
        Đã tạo tài khoản! Hãy mở email <b>{email}</b> và bấm liên kết xác minh để bắt đầu.
        {devMailbox && (
          <>
            {" "}
            (Chạy local: xem email tại <a className="font-semibold underline" href="/dev/mailbox">/dev/mailbox</a>)
          </>
        )}
      </Alert>
    );

  return (
    <>
      <form onSubmit={submit}>
        <Field label="Họ tên" autoComplete="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Mật khẩu" type="password" autoComplete="new-password" required minLength={8} maxLength={128} hint="Ít nhất 8 ký tự" value={password} onChange={(e) => setPassword(e.target.value)} />
        {referral !== undefined && next !== "/quan/dang-ky" && (
          <Field label="Mã giới thiệu (nếu có)" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={8} autoCapitalize="characters" />
        )}
        <Alert kind="error">{error}</Alert>
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Đang tạo…" : "Tạo tài khoản"}
        </Button>
      </form>
      {google && (
        <Button type="button" variant="secondary" className="mt-3 w-full" onClick={() => authClient.signIn.social({ provider: "google", callbackURL: next })}>
          Đăng ký bằng Google
        </Button>
      )}
    </>
  );
}

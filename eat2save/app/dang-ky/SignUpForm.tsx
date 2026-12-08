"use client";

import { useState } from "react";
import { authClient } from "@/src/components/auth-client";
import { Alert, Button, Field } from "@/src/components/form";
import { GoogleButton, OrDivider } from "@/src/components/GoogleButton";

/** `emailLogin` = false ⇒ chỉ còn nút Google (BR-41: chưa gửi được email xác minh). */
export function SignUpForm({
  next,
  google,
  emailLogin,
  merchant,
  referral,
  devMailbox,
  errorCallbackURL,
}: {
  next: string;
  google: boolean;
  emailLogin: boolean;
  merchant: boolean;
  referral: string;
  devMailbox: boolean;
  errorCallbackURL: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ref, setRef] = useState(referral);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  // Có mã giới thiệu ⇒ vào được tài khoản thì về /tai-khoan. Mã lưu tạm trong sessionStorage để ReferralApply
  // tự áp (dùng cho cả đăng ký email lẫn Google); mã chỉ đến từ link (?ref=) thì vẫn phải bấm "Áp dụng".
  const code = merchant ? "" : ref.trim().toUpperCase();
  const callbackURL = code ? `/tai-khoan?ref=${encodeURIComponent(code)}` : next;
  const rememberRef = () => {
    if (code) sessionStorage.setItem("e2s_ref", code);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    rememberRef();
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

  const refField = !merchant && (
    <Field label="Mã giới thiệu (nếu có)" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={8} autoCapitalize="characters" />
  );

  return (
    <>
      {!emailLogin && google && refField}
      {google && (
        <GoogleButton
          label={merchant ? "Tiếp tục với Google" : "Đăng ký bằng Google"}
          callbackURL={callbackURL}
          errorCallbackURL={errorCallbackURL}
          beforeStart={rememberRef}
        />
      )}
      {google && emailLogin && <OrDivider>hoặc dùng email</OrDivider>}
      {emailLogin && (
        <form onSubmit={submit}>
          <Field label="Họ tên" autoComplete="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Field label="Mật khẩu" type="password" autoComplete="new-password" required minLength={8} maxLength={128} hint="Ít nhất 8 ký tự" value={password} onChange={(e) => setPassword(e.target.value)} />
          {refField}
          <Alert kind="error">{error}</Alert>
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Đang tạo…" : "Tạo tài khoản"}
          </Button>
        </form>
      )}
    </>
  );
}

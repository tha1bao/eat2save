"use client";

import { useState } from "react";
import { authClient } from "@/src/components/auth-client";
import { Alert, Button, Field } from "@/src/components/form";

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/dat-lai-mat-khau" });
        if (error?.status === 429) setError("Bạn thử quá nhiều lần, vui lòng đợi 1 phút");
        // Không tiết lộ email có tồn tại hay không.
        else setMsg("Nếu email có trong hệ thống, bạn sẽ nhận được liên kết đặt lại mật khẩu.");
      }}
    >
      <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <Alert kind="error">{error}</Alert>
      <Alert kind="success">{msg}</Alert>
      <Button type="submit" className="w-full">
        Gửi liên kết
      </Button>
    </form>
  );
}

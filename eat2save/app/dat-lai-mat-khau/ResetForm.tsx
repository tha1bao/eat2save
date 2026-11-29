"use client";

import { useState } from "react";
import { authClient } from "@/src/components/auth-client";
import { Alert, Button, Field } from "@/src/components/form";

export function ResetForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  if (done)
    return (
      <Alert kind="success">
        Đã đổi mật khẩu. <a href="/dang-nhap" className="font-semibold underline">Đăng nhập</a>
      </Alert>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const { error } = await authClient.resetPassword({ newPassword: password, token });
        if (error) setError("Liên kết không hợp lệ hoặc đã hết hạn");
        else setDone(true);
      }}
    >
      <Field label="Mật khẩu mới" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
      <Alert kind="error">{error}</Alert>
      <Button type="submit" className="w-full">
        Đổi mật khẩu
      </Button>
    </form>
  );
}

"use client";

import { useEffect, useState } from "react";
import { post } from "@/src/components/client-api";
import { Alert, Button, Field } from "@/src/components/form";

export function ReferralApply({ initial }: { initial: string }) {
  const [code, setCode] = useState(initial);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  async function apply(c: string) {
    setError("");
    const r = await post("/api/referrals/apply", { code: c });
    if (r.ok) {
      setMsg("Đã ghi nhận mã giới thiệu. Người giới thiệu nhận thưởng khi bạn lấy đơn đầu tiên.");
      sessionStorage.removeItem("e2s_ref");
    } else setError(r.error);
  }

  useEffect(() => {
    // Mã nhập lúc đăng ký (lưu tạm trên trình duyệt) được áp sau khi xác minh email.
    const saved = initial || sessionStorage.getItem("e2s_ref") || "";
    if (saved) {
      setCode(saved);
      void apply(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void apply(code.trim().toUpperCase());
      }}
    >
      <Field label="Mã giới thiệu" value={code} onChange={(e) => setCode(e.target.value)} maxLength={8} autoCapitalize="characters" />
      <Alert kind="success">{msg}</Alert>
      <Alert kind="error">{error}</Alert>
      <Button type="submit">Áp dụng</Button>
    </form>
  );
}

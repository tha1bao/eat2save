"use client";

import { useEffect, useState } from "react";
import { post } from "@/src/components/client-api";
import { Alert, Button, Field } from "@/src/components/form";

export function ReferralApply({ initial }: { initial: string }) {
  const [code, setCode] = useState(initial);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");

  async function apply(c: string) {
    setError("");
    setHint("");
    const r = await post("/api/referrals/apply", { code: c });
    if (r.ok) {
      setMsg("Đã ghi nhận mã giới thiệu. Người giới thiệu nhận thưởng khi bạn lấy đơn đầu tiên.");
      sessionStorage.removeItem("e2s_ref");
    } else setError(r.error);
  }

  useEffect(() => {
    // Mã nhập lúc đăng ký trên chính trình duyệt này (lưu tạm) được áp tự động sau khi xác minh email.
    // Mã chỉ đến từ link (?ref=) thì chỉ điền sẵn, chờ người dùng bấm "Áp dụng": tránh việc ai đó gửi link
    // để tự gắn mình làm người giới thiệu của tài khoản người khác.
    const saved = sessionStorage.getItem("e2s_ref") || "";
    if (saved && (!initial || initial.toUpperCase() === saved)) {
      setCode(saved);
      void apply(saved);
    } else if (initial) {
      setHint("Kiểm tra mã giới thiệu rồi bấm “Áp dụng” để xác nhận.");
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
      {hint && <p className="mt-1 text-sm text-gray-800">{hint}</p>}
      <Alert kind="success">{msg}</Alert>
      <Alert kind="error">{error}</Alert>
      <Button type="submit">Áp dụng</Button>
    </form>
  );
}

"use client";

import { useEffect, useState } from "react";

/** Đếm ngược 15 phút + hỏi trạng thái mỗi 3 giây, tự chuyển sang trang đơn khi đã thanh toán. */
export function PaymentWatcher({ orderId, expiresAt }: { orderId: string; expiresAt: number }) {
  const [left, setLeft] = useState(() => Math.max(0, expiresAt - Date.now()));
  const [status, setStatus] = useState("pending_payment");

  useEffect(() => {
    const t = setInterval(() => setLeft(Math.max(0, expiresAt - Date.now())), 1000);
    return () => clearInterval(t);
  }, [expiresAt]);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const r = await fetch(`/api/orders/${orderId}`, { cache: "no-store" });
        const d = (await r.json()) as { status?: string };
        if (stop || !d.status) return;
        setStatus(d.status);
        if (d.status !== "pending_payment") {
          window.location.href = d.status === "expired" ? `/thanh-toan/${orderId}` : `/don-hang/${orderId}`;
        }
      } catch {
        /* thử lại lượt sau */
      }
    };
    const t = setInterval(tick, 3000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [orderId]);

  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  return (
    <div className="mt-4 rounded-xl bg-brand-50 p-3 text-center">
      <p className="text-sm text-gray-800">Thời gian giữ suất còn</p>
      <p className="font-mono text-3xl font-bold text-brand-900" aria-hidden="true">
        {String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
      </p>
      <p className="sr-only" aria-live="polite">
        {left === 0 ? "Đã hết thời gian giữ suất" : `Còn ${m} phút`}
      </p>
      <p role="status" className="mt-1 text-sm text-gray-800">
        {status === "pending_payment" ? "Đang chờ tiền về… trang sẽ tự chuyển khi nhận được." : "Đã nhận thanh toán, đang chuyển trang…"}
      </p>
    </div>
  );
}

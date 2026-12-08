"use client";

import { useEffect, useState } from "react";

/** Dưới mốc này đồng hồ chuyển đỏ để khách biết phải chuyển khoản ngay. */
const URGENT_MS = 3 * 60_000;

/** Đếm ngược 15 phút + hỏi trạng thái định kỳ, tự chuyển sang trang đơn khi đã thanh toán. Đặt ở đầu trang thanh toán. */
export function PaymentWatcher({ orderId, expiresAt, serverNow }: { orderId: string; expiresAt: number; serverNow: number }) {
  // Lần render đầu dùng giờ của server: server và lúc hydrate ra cùng một chữ (không lỗi hydration);
  // sau khi gắn vào trang mới đếm theo đồng hồ máy khách.
  const [left, setLeft] = useState(() => Math.max(0, expiresAt - serverNow));
  const [status, setStatus] = useState("pending_payment");

  useEffect(() => {
    const update = () => setLeft(Math.max(0, expiresAt - Date.now()));
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [expiresAt]);

  useEffect(() => {
    // Hỏi 3 giây/lần trong 2 phút đầu rồi 5 giây/lần. Khi tab bị ẩn (khách mở app ngân hàng để chuyển khoản)
    // thì ngừng hỏi, quay lại tab là hỏi ngay – đỡ tải cho server mà vẫn chuyển trang tức thì.
    let stop = false;
    let busy = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const started = Date.now();
    const schedule = () => {
      if (stop) return;
      clearTimeout(timer);
      timer = setTimeout(tick, Date.now() - started < 2 * 60_000 ? 3000 : 5000);
    };
    const tick = async () => {
      if (stop || busy || document.hidden) return;
      busy = true;
      try {
        const r = await fetch(`/api/orders/${orderId}`, { cache: "no-store" });
        const d = (await r.json()) as { status?: string };
        if (stop || !d.status) return;
        setStatus(d.status);
        if (d.status !== "pending_payment") {
          stop = true;
          window.location.href = d.status === "expired" ? `/thanh-toan/${orderId}` : `/don-hang/${orderId}`;
        }
      } catch {
        /* thử lại lượt sau */
      } finally {
        busy = false;
        schedule();
      }
    };
    const onVisible = () => {
      if (!document.hidden) void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    schedule();
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [orderId]);

  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  const urgent = left < URGENT_MS;
  const waiting = status === "pending_payment";
  const paid = !waiting && status !== "expired";
  return (
    <div className={`mt-3 rounded-xl p-3 ${urgent && !paid ? "bg-red-50" : "bg-brand-50"}`}>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-sm font-medium text-gray-800">Giữ suất cho bạn còn</span>
        <span className={`font-mono text-2xl font-bold ${urgent && !paid ? "text-red-800" : "text-brand-900"}`} aria-hidden="true">
          {String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
        </span>
      </p>
      <p className="sr-only" aria-live="polite">
        {left === 0 ? "Đã hết thời gian giữ suất" : `Còn ${m} phút`}
      </p>
      <p role="status" className="mt-1 flex items-center gap-2 text-sm text-gray-800">
        {waiting && <span aria-hidden="true" className="size-2 shrink-0 animate-pulse rounded-full bg-brand-600" />}
        {waiting ? "Đang chờ tiền về – trang tự chuyển khi nhận được." : paid ? "Đã nhận thanh toán, đang chuyển trang…" : "Đơn đã hết hạn, đang tải lại…"}
      </p>
    </div>
  );
}

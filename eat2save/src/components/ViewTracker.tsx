"use client";

import { useEffect } from "react";

/**
 * BR-38: báo một lượt xem deal/quán. Trang chỉ render thành phần này khi khách đang bật "Gợi ý theo sở thích".
 * Chỉ tính khi ở lại trang ≥ 1,5 giây (bỏ qua bấm nhầm); lỗi mạng / giới hạn tần suất thì bỏ qua, không ảnh hưởng trang.
 */
export function ViewTracker({ kind, id }: { kind: "deal" | "store"; id: string }) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch("/api/views", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, id }),
        credentials: "same-origin",
        keepalive: true,
      }).catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [kind, id]);
  return null;
}

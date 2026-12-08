"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

/**
 * Nút sao chép dùng chung. `label` nói rõ chép cái gì (vd "Sao chép số tài khoản").
 * compact: nút nhỏ ghi "Sao chép" đặt cạnh giá trị (tên đầy đủ vẫn đọc được qua aria-label).
 * Kết quả báo qua role=status; trình duyệt không cho chép (http, quyền) ⇒ báo để khách chép tay.
 */
export function CopyButton({ text, label, compact = false }: { text: string; label: string; compact?: boolean }) {
  const [state, setState] = useState<"idle" | "done" | "fail">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("fail");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2500);
  }

  const done = state === "done";
  return (
    <span className="inline-flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1">
      <button
        type="button"
        onClick={copy}
        aria-label={compact ? label : undefined}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border font-semibold ${compact ? "px-3 text-sm" : "px-4"} ${done ? "border-brand-700 bg-brand-700 text-white" : "border-brand-700 bg-white text-brand-800 hover:bg-brand-50"}`}
      >
        <Icon name={done ? "check" : "copy"} className="size-4" />
        {compact ? (done ? "Đã chép" : "Sao chép") : done ? "Đã sao chép" : label}
      </button>
      <span role="status" className={state === "fail" ? "text-sm text-red-800" : "sr-only"}>
        {done ? "Đã sao chép" : state === "fail" ? "Không chép được, hãy chép tay" : ""}
      </span>
    </span>
  );
}

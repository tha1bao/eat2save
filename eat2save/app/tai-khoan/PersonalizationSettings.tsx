"use client";
// BR-38: bật/tắt "Gợi ý theo sở thích" và xóa lịch sử xem của chính mình.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/src/components/client-api";

export function PersonalizationSettings({ enabled: initialEnabled, views: initialViews }: { enabled: boolean; views: number }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [views, setViews] = useState(initialViews);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function toggle() {
    const next = !enabled;
    setBusy(true);
    setMsg(null);
    const r = await api("/api/me/personalization", "PUT", { enabled: next });
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    setEnabled(next);
    setMsg({
      ok: true,
      text: next ? "Đã bật gợi ý theo sở thích." : "Đã tắt: không ghi lượt xem và không dùng lịch sử của bạn để gợi ý nữa.",
    });
    router.refresh();
  }

  async function clearHistory() {
    setBusy(true);
    setMsg(null);
    const r = await api<{ deleted: number }>("/api/me/views", "DELETE");
    setBusy(false);
    setConfirming(false);
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    setViews(0);
    setMsg({ ok: true, text: `Đã xóa ${r.data.deleted} lượt xem.` });
    router.refresh();
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="goi-y-title" className="font-bold">
            Gợi ý theo sở thích
          </h2>
          <p className="text-sm text-gray-800">
            Khi bật, Eat2Save dùng lượt xem deal/quán (giữ 90 ngày), đơn đã mua và đánh giá của bạn để gợi ý ở trang chủ, trang deal và bản đồ. Không dùng vị trí hay
            từ khóa tìm kiếm. Khi tắt, bạn vẫn thấy gợi ý chung (deal đang được đặt nhiều).
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-labelledby="goi-y-title"
          onClick={toggle}
          disabled={busy}
          className={`relative mt-1 inline-flex h-8 w-14 shrink-0 items-center rounded-full border-2 transition-colors disabled:opacity-60 ${enabled ? "border-brand-700 bg-brand-700" : "border-gray-500 bg-gray-200"}`}
        >
          <span aria-hidden="true" className={`inline-block size-6 rounded-full bg-white shadow transition-transform ${enabled ? "translate-x-[1.625rem]" : "translate-x-0.5"}`} />
        </button>
      </div>
      <p className="mt-1 text-sm font-semibold text-gray-900">{enabled ? "Đang bật" : "Đang tắt"}</p>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-green-100 pt-3">
        <p className="text-sm text-gray-800">{views > 0 ? `Đang lưu ${views} lượt xem.` : "Chưa có lịch sử xem."}</p>
        {views > 0 && !confirming && (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={busy}
            className="min-h-11 rounded-xl border border-red-700 bg-white px-4 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:opacity-60"
          >
            Xóa lịch sử xem
          </button>
        )}
        {confirming && (
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-gray-900">Xóa {views} lượt xem? Không hoàn tác được.</span>
            <button
              type="button"
              onClick={clearHistory}
              disabled={busy}
              className="min-h-11 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
            >
              Xóa
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={busy}
              className="min-h-11 rounded-xl border border-gray-400 bg-white px-4 text-sm font-semibold text-gray-900 hover:bg-gray-50"
            >
              Hủy
            </button>
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-gray-700">Đơn hàng và đánh giá vẫn được lưu cho việc đặt hàng; khi tắt gợi ý, chúng không được dùng để gợi ý nữa.</p>
      <p role="status" className={`mt-2 text-sm font-medium ${msg?.ok === false ? "text-red-800" : "text-brand-800"}`}>
        {msg?.text ?? ""}
      </p>
    </div>
  );
}

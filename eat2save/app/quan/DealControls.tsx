"use client";

import { useState } from "react";
import { api, post } from "@/src/components/client-api";
import { Alert, Button } from "@/src/components/form";

export function DealControls({ dealId, qtyTotal, sold }: { dealId: string; qtyTotal: number; sold: number }) {
  const [qty, setQty] = useState(qtyTotal);
  const [error, setError] = useState("");
  const [confirmClose, setConfirmClose] = useState(false);

  return (
    <div className="mt-3">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await api(`/api/merchant/deals/${dealId}`, "PATCH", { qtyTotal: qty });
          if (r.ok) window.location.reload();
          else setError(r.error);
        }}
      >
        <div>
          <label htmlFor={`qty-${dealId}`} className="block text-sm font-semibold">
            Tổng số suất (chỉ giảm, ≥ {sold})
          </label>
          <input id={`qty-${dealId}`} type="number" min={Math.max(1, sold)} max={qtyTotal} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="mt-1 min-h-11 w-28 rounded-xl border border-gray-400 px-3" />
        </div>
        <Button type="submit" variant="secondary" disabled={qty === qtyTotal}>
          Cập nhật
        </Button>
        {!confirmClose ? (
          <Button type="button" variant="danger" onClick={() => setConfirmClose(true)}>
            Ngừng bán
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="danger"
              onClick={async () => {
                const r = await post(`/api/merchant/deals/${dealId}/close`);
                if (r.ok) window.location.reload();
                else setError(r.error);
              }}
            >
              Xác nhận ngừng bán
            </Button>
            <Button type="button" variant="secondary" onClick={() => setConfirmClose(false)}>
              Thôi
            </Button>
          </>
        )}
      </form>
      <Alert kind="error">{error}</Alert>
    </div>
  );
}

export function RepostButton({ storeId }: { storeId: string }) {
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        onClick={async () => {
          setError("");
          const r = await post<{ created: number; found: number; skipped: unknown[] }>("/api/merchant/deals/repost", { storeId });
          if (!r.ok) return setError(r.error);
          if (r.data.found === 0) return setMsg("Hôm qua quán không có deal nào để đăng lại.");
          setMsg(`Đã đăng lại ${r.data.created}/${r.data.found} deal${r.data.skipped.length ? " (bỏ qua deal có giờ lấy đã qua)" : ""}.`);
          if (r.data.created > 0) setTimeout(() => window.location.reload(), 1200);
        }}
      >
        🔁 Đăng lại deal hôm qua
      </Button>
      <div className="w-full">
        <Alert kind="success">{msg}</Alert>
        <Alert kind="error">{error}</Alert>
      </div>
    </>
  );
}

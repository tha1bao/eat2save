"use client";

import { useMemo, useState } from "react";
import { post } from "@/src/components/client-api";
import { Alert, Button } from "@/src/components/form";
import { ActionBar } from "@/src/components/ui";
import { formatVnd } from "@/src/lib/rules/money";
import { computeAmountDue } from "@/src/lib/rules/pricing";

type Props = { dealId: string; price: number; maxQty: number; voucher: number; balance: number; pointsBlock: number; pointsBlockValue: number; pointsMaxBps: number };

export function OrderForm(p: Props) {
  const [qty, setQty] = useState(1);
  const [usePoints, setUsePoints] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Hiển thị ước tính; số tiền thật do server tính lại (BR-16).
  const est = useMemo(
    () =>
      computeAmountDue({
        unitPrice: p.price,
        qty,
        voucher: p.voucher,
        pointsRequested: usePoints ? p.balance : 0,
        pointsBalance: p.balance,
        settings: { pointsBlock: p.pointsBlock, pointsBlockValue: p.pointsBlockValue, pointsMaxBps: p.pointsMaxBps },
      }),
    [p, qty, usePoints],
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = await post<{ id: string }>("/api/orders", { dealId: p.dealId, qty, usePoints: usePoints ? p.balance : 0 });
    if (r.ok) window.location.href = `/thanh-toan/${r.data.id}`;
    else {
      setError(r.error);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <fieldset>
        <legend className="mb-2 font-bold">Số suất (tối đa 3)</legend>
        <div className="flex gap-2">
          {[1, 2, 3].map((n) => (
            <label key={n} className={`flex min-h-11 min-w-14 cursor-pointer items-center justify-center rounded-xl border px-4 font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-blue-700 ${qty === n ? "border-brand-700 bg-brand-700 text-white" : "border-gray-400 bg-white"} ${n > p.maxQty ? "opacity-50" : ""}`}>
              <input type="radio" name="qty" value={n} checked={qty === n} disabled={n > p.maxQty} onChange={() => setQty(n)} className="sr-only" />
              {n}
            </label>
          ))}
        </div>
      </fieldset>

      {p.balance >= p.pointsBlock && (
        <label className="mt-4 flex min-h-11 items-center gap-3">
          <input type="checkbox" checked={usePoints} onChange={(e) => setUsePoints(e.target.checked)} className="h-5 w-5 accent-green-700" />
          <span>
            Dùng Rescue Points (đang có <b>{p.balance}</b> điểm)
          </span>
        </label>
      )}

      <dl className="mt-4 space-y-1 text-sm">
        <div className="flex justify-between">
          <dt>Tạm tính ({qty} suất)</dt>
          <dd>{formatVnd(est.subtotal)}</dd>
        </div>
        {est.voucherApplied > 0 && (
          <div className="flex justify-between text-brand-800">
            <dt>Voucher đơn đầu</dt>
            <dd>−{formatVnd(est.voucherApplied)}</dd>
          </div>
        )}
        {est.pointsDiscount > 0 && (
          <div className="flex justify-between text-brand-800">
            <dt>Dùng {est.pointsUsed} điểm</dt>
            <dd>−{formatVnd(est.pointsDiscount)}</dd>
          </div>
        )}
        <div className="flex justify-between border-t pt-2 text-base font-bold">
          <dt>Cần thanh toán</dt>
          <dd>{formatVnd(est.amountDue)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-gray-700">Suất được giữ 15 phút để bạn chuyển khoản. Bạn tự đến quán lấy trong khung giờ.</p>

      {/* Điện thoại: số tiền + nút đặt luôn nằm ở đáy màn hình, không phải cuộn tìm. */}
      <ActionBar>
        {error && (
          <div className="basis-full">
            <Alert kind="error">{error}</Alert>
          </div>
        )}
        <div className="min-w-0 md:hidden" aria-hidden="true">
          <p className="text-xs text-gray-700">Cần thanh toán</p>
          <p className="text-lg font-extrabold leading-tight text-brand-900">{formatVnd(est.amountDue)}</p>
        </div>
        <Button type="submit" disabled={busy} className="flex-1 md:w-full">
          {busy ? "Đang giữ suất…" : "Đặt và thanh toán"}
        </Button>
      </ActionBar>
    </form>
  );
}

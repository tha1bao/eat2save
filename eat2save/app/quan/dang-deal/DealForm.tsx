"use client";

import { useMemo, useState } from "react";
import { post, uploadImage } from "@/src/components/client-api";
import { Alert, Button, Field, TextArea } from "@/src/components/form";
import { formatVnd } from "@/src/lib/rules/money";
import { COMBO_PRICES, checkDiscount, validOriginalRange } from "@/src/lib/rules/pricing";

type Item = { name: string; quantity: number };

function nowPlus(min: number) {
  const d = new Date(Date.now() + min * 60_000);
  const vn = new Date(d.getTime() + 7 * 3600_000);
  const m = Math.ceil(vn.getUTCMinutes() / 5) * 5;
  vn.setUTCMinutes(m, 0, 0);
  return `${String(vn.getUTCHours()).padStart(2, "0")}:${String(vn.getUTCMinutes()).padStart(2, "0")}`;
}

export function DealForm({ storeId }: { storeId: string }) {
  const [kind, setKind] = useState<"combo" | "item">("combo");
  const [size, setSize] = useState<"S" | "M" | "L">("M");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState(0);
  const [original, setOriginal] = useState(0);
  const [qty, setQty] = useState(5);
  const [start, setStart] = useState(() => nowPlus(30));
  const [end, setEnd] = useState(() => nowPlus(210));
  const [items, setItems] = useState<Item[]>([{ name: "", quantity: 1 }]);
  const [note, setNote] = useState("");
  const [imageKey, setImageKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const effPrice = kind === "combo" ? COMBO_PRICES[size] : price;
  const range = kind === "combo" ? validOriginalRange(COMBO_PRICES[size]) : null;
  const discount = useMemo(() => (effPrice > 0 && original > 0 ? checkDiscount(effPrice, original) : null), [effPrice, original]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = await post("/api/merchant/deals", {
      storeId,
      kind,
      size: kind === "combo" ? size : null,
      title: title || (kind === "combo" ? `Combo ${size}` : ""),
      price: kind === "item" ? price : undefined,
      originalPrice: original,
      qtyTotal: qty,
      pickupStart: start,
      pickupEnd: end,
      imageKey,
      allergyNote: note,
      items: items.filter((i) => i.name.trim()),
    });
    setBusy(false);
    if (r.ok) window.location.href = `/quan?store=${storeId}`;
    else setError(r.error);
  }

  return (
    <form onSubmit={submit}>
      <fieldset className="mb-3">
        <legend className="text-sm font-semibold">Loại deal</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {(
            [
              ["combo", "Combo túi bất ngờ (S/M/L)"],
              ["item", "Món lẻ"],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className={`flex min-h-11 cursor-pointer items-center rounded-xl border px-3 font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-blue-700 ${kind === k ? "border-brand-700 bg-brand-700 text-white" : "border-gray-400"}`}>
              <input type="radio" name="kind" className="sr-only" checked={kind === k} onChange={() => setKind(k)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {kind === "combo" && (
        <fieldset className="mb-3">
          <legend className="text-sm font-semibold">Size combo (giá cố định)</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {(["S", "M", "L"] as const).map((s) => (
              <label key={s} className={`flex min-h-11 cursor-pointer items-center rounded-xl border px-3 font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-blue-700 ${size === s ? "border-brand-700 bg-brand-700 text-white" : "border-gray-400"}`}>
                <input type="radio" name="size" className="sr-only" checked={size === s} onChange={() => setSize(s)} />
                {s} · {formatVnd(COMBO_PRICES[s])}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <Field label="Tên deal" maxLength={80} placeholder={kind === "combo" ? `Combo ${size}` : "VD: Croissant bơ"} required={kind === "item"} value={title} onChange={(e) => setTitle(e.target.value)} />
      {kind === "item" && <Field label="Giá bán (đ)" type="number" min={1000} step={1000} required value={price || ""} onChange={(e) => setPrice(Number(e.target.value))} />}
      <Field
        label="Tổng giá gốc (đ)"
        type="number"
        min={1000}
        step={500}
        required
        value={original || ""}
        onChange={(e) => setOriginal(Number(e.target.value))}
        hint={range ? `Combo ${size} cần giá gốc từ ${formatVnd(range.min)} đến ${formatVnd(range.max)} (giảm 20–40%)` : "Giảm giá phải từ 20% đến 40%"}
      />
      {discount && (
        <p role="status" className={`-mt-1 mb-3 text-sm font-semibold ${discount.ok ? "text-brand-800" : "text-red-800"}`}>
          {discount.ok ? `Giảm ${Math.round((1 - effPrice / original) * 100)}% – hợp lệ` : discount.message}
        </p>
      )}

      {kind === "combo" && (
        <fieldset className="mb-3 rounded-xl border border-gray-300 p-3">
          <legend className="px-1 text-sm font-semibold">Trong combo có gì (bắt buộc ghi rõ)</legend>
          {items.map((it, i) => (
            <div key={i} className="mb-2 flex items-end gap-2">
              <div className="flex-1">
                <label htmlFor={`it-${i}`} className="block text-xs font-semibold">
                  Món {i + 1}
                </label>
                <input id={`it-${i}`} required={i === 0} maxLength={80} value={it.name} onChange={(e) => setItems((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} className="mt-1 min-h-11 w-full rounded-xl border border-gray-400 px-3" />
              </div>
              <div>
                <label htmlFor={`iq-${i}`} className="block text-xs font-semibold">
                  SL
                </label>
                <input id={`iq-${i}`} type="number" min={1} max={20} value={it.quantity} onChange={(e) => setItems((l) => l.map((x, j) => (j === i ? { ...x, quantity: Number(e.target.value) } : x)))} className="mt-1 min-h-11 w-20 rounded-xl border border-gray-400 px-3" />
              </div>
              {items.length > 1 && (
                <button type="button" aria-label={`Xóa món ${i + 1}`} onClick={() => setItems((l) => l.filter((_, j) => j !== i))} className="min-h-11 rounded-xl border border-gray-400 px-3">
                  ✕
                </button>
              )}
            </div>
          ))}
          {items.length < 20 && (
            <Button type="button" variant="secondary" onClick={() => setItems((l) => [...l, { name: "", quantity: 1 }])}>
              + Thêm món
            </Button>
          )}
        </fieldset>
      )}

      <Field label="Số suất" type="number" min={1} max={500} required value={qty} onChange={(e) => setQty(Number(e.target.value))} />
      <div className="grid grid-cols-2 gap-2">
        <Field label="Lấy từ" type="time" required value={start} onChange={(e) => setStart(e.target.value)} />
        <Field label="Đến" type="time" required value={end} onChange={(e) => setEnd(e.target.value)} hint="Trong hôm nay, muộn nhất 23:59" />
      </div>
      <TextArea label="Dị ứng / thành phần (VD: có sữa, trứng, đậu phộng)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="mb-3">
        <label htmlFor="deal-img" className="block text-sm font-semibold">
          Ảnh deal (không bắt buộc, ≤ 2 MB)
        </label>
        <input
          id="deal-img"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="mt-1 block min-h-11 w-full text-sm"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const r = await uploadImage(f, "deal");
            if (r.ok) setImageKey(r.data.key);
            else setError(r.error);
          }}
        />
        {imageKey && <img src={`/img/${imageKey}`} alt="Ảnh deal đã tải lên" className="mt-2 h-24 rounded-lg object-cover" />}
      </div>
      <Alert kind="error">{error}</Alert>
      <Button type="submit" disabled={busy} className="w-full">
        {busy ? "Đang đăng…" : "Đăng deal"}
      </Button>
    </form>
  );
}

"use client";

import { useState } from "react";
import { post, uploadImage } from "@/src/components/client-api";
import { Alert, BankFields, Button, TextArea } from "@/src/components/form";

const emptyBank = { bankName: "", bankAccount: "", bankHolder: "" };

function useSubmit() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(url: string, body: unknown) {
    setBusy(true);
    setError("");
    const r = await post(url, body);
    if (r.ok) window.location.reload();
    else {
      setError(r.error);
      setBusy(false);
    }
  }
  return { error, busy, run };
}

export function CancelForm({ orderId }: { orderId: string }) {
  const [bank, setBank] = useState(emptyBank);
  const [open, setOpen] = useState(false);
  const s = useSubmit();
  if (!open)
    return (
      <Button variant="danger" onClick={() => setOpen(true)}>
        Hủy đơn này
      </Button>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        s.run(`/api/orders/${orderId}/cancel`, bank);
      }}
    >
      <BankFields value={bank} onChange={setBank} />
      <Alert kind="error">{s.error}</Alert>
      <div className="flex gap-2">
        <Button type="submit" variant="danger" disabled={s.busy}>
          Xác nhận hủy
        </Button>
        <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
          Không hủy
        </Button>
      </div>
    </form>
  );
}

export function RefundBankForm({ orderId }: { orderId: string }) {
  const [bank, setBank] = useState(emptyBank);
  const s = useSubmit();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        s.run(`/api/orders/${orderId}/refund-bank`, bank);
      }}
    >
      <BankFields value={bank} onChange={setBank} />
      <Alert kind="error">{s.error}</Alert>
      <Button type="submit" disabled={s.busy}>
        Gửi thông tin nhận tiền
      </Button>
    </form>
  );
}

export function ComplaintForm({ orderId }: { orderId: string }) {
  const [reason, setReason] = useState("");
  const [bank, setBank] = useState(emptyBank);
  const [photos, setPhotos] = useState<string[]>([]);
  const [upErr, setUpErr] = useState("");
  const s = useSubmit();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        s.run(`/api/orders/${orderId}/complaint`, { reason, photoKeys: photos, ...bank });
      }}
    >
      <TextArea label="Lý do (thiếu món, hỏng, khác mô tả…)" required minLength={10} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="mb-3">
        <label htmlFor="cp-photos" className="block text-sm font-semibold">
          Ảnh minh chứng (tối đa 3, mỗi ảnh ≤ 2 MB)
        </label>
        <input
          id="cp-photos"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={photos.length >= 3}
          className="mt-1 block min-h-11 w-full text-sm"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            setUpErr("");
            const r = await uploadImage(f, "complaint");
            if (r.ok) setPhotos((p) => [...p, r.data.key].slice(0, 3));
            else setUpErr(r.error);
          }}
        />
        <p role="status" className="mt-1 text-sm text-gray-800">
          Đã tải {photos.length}/3 ảnh
        </p>
        <Alert kind="error">{upErr}</Alert>
      </div>
      <BankFields value={bank} onChange={setBank} />
      <Alert kind="error">{s.error}</Alert>
      <Button type="submit" disabled={s.busy}>
        Gửi khiếu nại
      </Button>
    </form>
  );
}

export function ReviewForm({ orderId }: { orderId: string }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const s = useSubmit();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        s.run(`/api/orders/${orderId}/review`, { rating, comment });
      }}
    >
      <fieldset className="mb-3">
        <legend className="text-sm font-semibold">Số sao</legend>
        <div className="mt-1 flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer text-3xl has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-blue-700">
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" aria-label={`${n} sao`} />
              <span aria-hidden="true" className={n <= rating ? "text-amber-600" : "text-gray-400"}>
                ★
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextArea label="Nhận xét (không bắt buộc)" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
      <Alert kind="error">{s.error}</Alert>
      <Button type="submit" disabled={s.busy}>
        Gửi đánh giá
      </Button>
    </form>
  );
}

"use client";

import { useState } from "react";
import { post, api } from "@/src/components/client-api";
import { Alert, Button, Field, Select, TextArea } from "@/src/components/form";
import type { Settings } from "@/src/lib/rules/settings";

function useAction() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(url: string, body: unknown, method = "POST") {
    setBusy(true);
    setError("");
    const r = method === "POST" ? await post(url, body) : await api(url, method, body);
    setBusy(false);
    if (r.ok) window.location.reload();
    else setError(r.error);
    return r;
  }
  return { error, busy, run };
}

export function StoreStatusButtons({ storeId, status }: { storeId: string; status: "pending" | "active" | "suspended" }) {
  const a = useAction();
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {status !== "active" && (
        <Button disabled={a.busy} onClick={() => a.run(`/api/admin/stores/${storeId}/status`, { status: "active" })}>
          {status === "pending" ? "Duyệt quán" : "Mở khóa"}
        </Button>
      )}
      {status !== "suspended" && (
        <Button variant="danger" disabled={a.busy} onClick={() => a.run(`/api/admin/stores/${storeId}/status`, { status: "suspended" })}>
          Khóa quán
        </Button>
      )}
      <Alert kind="error">{a.error}</Alert>
    </div>
  );
}

export function ResolveComplaint({ complaintId, max }: { complaintId: string; max: number }) {
  const a = useAction();
  const [accept, setAccept] = useState(true);
  const [amount, setAmount] = useState(max);
  const [fault, setFault] = useState<"merchant" | "other">("merchant");
  const [note, setNote] = useState("");
  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault();
        void a.run(`/api/admin/complaints/${complaintId}/resolve`, accept ? { accept: true, refundAmount: amount, fault, note } : { accept: false, note });
      }}
    >
      <Select label="Quyết định" value={accept ? "1" : "0"} onChange={(e) => setAccept(e.target.value === "1")}>
        <option value="1">Chấp nhận – hoàn tiền</option>
        <option value="0">Từ chối</option>
      </Select>
      {accept && (
        <>
          <Field label={`Số tiền hoàn (tối đa ${max.toLocaleString("vi-VN")}đ)`} type="number" min={1} max={max} required value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
          <Select label="Bên chịu lỗi" value={fault} onChange={(e) => setFault(e.target.value as "merchant" | "other")}>
            <option value="merchant">Quán (trừ vào tiền đối soát)</option>
            <option value="other">E2S / khác (E2S chịu)</option>
          </Select>
        </>
      )}
      <TextArea label="Ghi chú gửi khách" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      <Alert kind="error">{a.error}</Alert>
      <Button type="submit" disabled={a.busy}>
        Lưu quyết định
      </Button>
    </form>
  );
}

export function TxRefForm({ url, label }: { url: string; label: string }) {
  const a = useAction();
  const [txRef, setTxRef] = useState("");
  return (
    <form
      className="mt-2 flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void a.run(url, { txRef });
      }}
    >
      <div className="flex-1">
        <Field label="Mã giao dịch ngân hàng" required minLength={3} maxLength={64} value={txRef} onChange={(e) => setTxRef(e.target.value)} />
      </div>
      <Button type="submit" disabled={a.busy} className="mb-3">
        {label}
      </Button>
      <div className="w-full">
        <Alert kind="error">{a.error}</Alert>
      </div>
    </form>
  );
}

export function ResolveManual({ id }: { id: string }) {
  const a = useAction();
  const [note, setNote] = useState("");
  return (
    <form
      className="mt-2"
      onSubmit={(e) => {
        e.preventDefault();
        void a.run(`/api/admin/manual/${id}/resolve`, { note });
      }}
    >
      <Field label="Cách đã xử lý (VD: đã hoàn tiền, mã GD…)" required minLength={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      <Alert kind="error">{a.error}</Alert>
      <Button type="submit" disabled={a.busy}>
        Đánh dấu đã xử lý
      </Button>
    </form>
  );
}

export function CreatePayout({ stores }: { stores: { id: string; name: string }[] }) {
  const a = useAction();
  const [storeId, setStoreId] = useState(stores[0]?.id ?? "");
  const [date, setDate] = useState(() => new Date(Date.now() - 7 * 86400_000 + 7 * 3600_000).toISOString().slice(0, 10));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // Giữa trưa giờ VN của ngày đã chọn ⇒ thuộc đúng kỳ.
        void a.run("/api/admin/payouts", { storeId, at: Date.parse(`${date}T12:00:00+07:00`) });
      }}
    >
      <Select label="Quán" value={storeId} onChange={(e) => setStoreId(e.target.value)}>
        {stores.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </Select>
      <Field label="Một ngày bất kỳ trong kỳ cần đối soát" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
      <Alert kind="error">{a.error}</Alert>
      <Button type="submit" disabled={a.busy || !storeId}>
        Tạo bảng đối soát
      </Button>
    </form>
  );
}

const SETTING_FIELDS: { key: Exclude<keyof Settings, "payoutCycle">; label: string; hint?: string }[] = [
  { key: "commissionBps", label: "Hoa hồng E2S (bps)", hint: "1500 = 15%" },
  { key: "paymentFeeBps", label: "Phí thanh toán (bps)", hint: "80 = 0,8%" },
  { key: "householdTaxBps", label: "Thuế khấu trừ hộ kinh doanh (bps)", hint: "150 = 1,5%" },
  { key: "firstOrderVoucher", label: "Voucher đơn đầu (đ)" },
  { key: "pointsPerThousand", label: "Điểm mỗi 1.000đ" },
  { key: "pointsBlock", label: "Số điểm mỗi lần đổi" },
  { key: "pointsBlockValue", label: "Giá trị mỗi lần đổi (đ)" },
  { key: "pointsMaxBps", label: "Điểm tối đa trên đơn (bps)", hint: "3000 = 30%" },
  { key: "pointsExpiryMonths", label: "Điểm hết hạn sau (tháng không tích)" },
  { key: "referralReward", label: "Thưởng giới thiệu (điểm)" },
  { key: "referralMonthlyCap", label: "Giới hạn giới thiệu / tháng" },
];

export function SettingsForm({ initial }: { initial: Settings }) {
  const a = useAction();
  const [v, setV] = useState(initial);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void a.run("/api/admin/settings", v, "PUT");
      }}
    >
      {SETTING_FIELDS.map((f) => (
        <Field key={f.key} label={f.label} hint={f.hint} type="number" min={0} required value={v[f.key]} onChange={(e) => setV((s) => ({ ...s, [f.key]: Number(e.target.value) }))} />
      ))}
      <Select label="Chu kỳ đối soát" value={v.payoutCycle} onChange={(e) => setV((s) => ({ ...s, payoutCycle: e.target.value as Settings["payoutCycle"] }))}>
        <option value="daily">Hằng ngày</option>
        <option value="weekly">Hằng tuần</option>
        <option value="biweekly">2 tuần một lần</option>
      </Select>
      <p className="mb-3 text-sm text-gray-800">Thay đổi chỉ áp dụng cho đơn mới; đơn cũ giữ tỉ lệ lúc đặt.</p>
      <Alert kind="error">{a.error}</Alert>
      <Button type="submit" disabled={a.busy}>
        Lưu cấu hình
      </Button>
    </form>
  );
}

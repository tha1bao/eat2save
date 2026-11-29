"use client";

import { useState } from "react";
import { api, uploadImage } from "@/src/components/client-api";
import { Alert, Button, Field, Select, TextArea } from "@/src/components/form";

type StoreValues = {
  name: string;
  type: "bakery" | "cafe" | "rice";
  address: string;
  lat: number;
  lng: number;
  phone: string;
  description: string;
  imageKey: string | null;
  bankName: string;
  bankAccount: string;
  bankHolder: string;
  taxType: "household" | "company";
};

const EMPTY: StoreValues = {
  name: "",
  type: "bakery",
  address: "",
  lat: 21.0136,
  lng: 105.5269,
  phone: "",
  description: "",
  imageKey: null,
  bankName: "",
  bankAccount: "",
  bankHolder: "",
  taxType: "household",
};

export function StoreForm({ storeId, initial }: { storeId?: string; initial?: StoreValues }) {
  const [v, setV] = useState<StoreValues>(initial ?? EMPTY);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof StoreValues>(k: K, val: StoreValues[K]) => setV((s) => ({ ...s, [k]: val }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setOk("");
    const r = storeId ? await api(`/api/merchant/stores/${storeId}`, "PUT", v) : await api<{ id: string }>("/api/merchant/stores", "POST", v);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    if (storeId) setOk("Đã lưu thông tin quán.");
    else window.location.href = `/quan?store=${(r.data as { id: string }).id}`;
  }

  return (
    <form onSubmit={submit}>
      <Field label="Tên quán" required maxLength={80} value={v.name} onChange={(e) => set("name", e.target.value)} />
      <Select label="Loại quán" value={v.type} onChange={(e) => set("type", e.target.value as StoreValues["type"])}>
        <option value="bakery">Tiệm bánh</option>
        <option value="cafe">Cà phê</option>
        <option value="rice">Quán cơm</option>
      </Select>
      <Field label="Địa chỉ" required maxLength={200} value={v.address} onChange={(e) => set("address", e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <Field label="Vĩ độ" type="number" step="0.000001" required value={v.lat} onChange={(e) => set("lat", Number(e.target.value))} />
        <Field label="Kinh độ" type="number" step="0.000001" required value={v.lng} onChange={(e) => set("lng", Number(e.target.value))} />
      </div>
      <Button
        type="button"
        variant="secondary"
        className="mb-3"
        onClick={() =>
          navigator.geolocation?.getCurrentPosition((p) => setV((s) => ({ ...s, lat: Number(p.coords.latitude.toFixed(6)), lng: Number(p.coords.longitude.toFixed(6)) })))
        }
      >
        📍 Lấy vị trí hiện tại
      </Button>
      <Field label="Số điện thoại quán" type="tel" required inputMode="tel" value={v.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" />
      <TextArea label="Giới thiệu ngắn" maxLength={1000} value={v.description} onChange={(e) => set("description", e.target.value)} />
      <div className="mb-3">
        <label htmlFor="store-img" className="block text-sm font-semibold">
          Ảnh quán (JPG/PNG/WebP ≤ 2 MB)
        </label>
        <input
          id="store-img"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="mt-1 block min-h-11 w-full text-sm"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const r = await uploadImage(f, "store");
            if (r.ok) set("imageKey", r.data.key);
            else setError(r.error);
          }}
        />
        {v.imageKey && <img src={`/img/${v.imageKey}`} alt="Ảnh quán đã tải lên" className="mt-2 h-24 rounded-lg object-cover" />}
      </div>
      <fieldset className="mb-2 rounded-xl border border-gray-300 p-3">
        <legend className="px-1 text-sm font-semibold">Tài khoản nhận tiền đối soát</legend>
        <Field label="Ngân hàng" required value={v.bankName} onChange={(e) => set("bankName", e.target.value)} />
        <Field label="Số tài khoản" required inputMode="numeric" pattern="\d{6,20}" value={v.bankAccount} onChange={(e) => set("bankAccount", e.target.value)} />
        <Field label="Tên chủ tài khoản" required value={v.bankHolder} onChange={(e) => set("bankHolder", e.target.value)} />
        <Select label="Loại hình" value={v.taxType} onChange={(e) => set("taxType", e.target.value as StoreValues["taxType"])}>
          <option value="household">Hộ kinh doanh (E2S khấu trừ thuế 1,5%)</option>
          <option value="company">Doanh nghiệp (tự kê khai thuế)</option>
        </Select>
      </fieldset>
      <Alert kind="error">{error}</Alert>
      <Alert kind="success">{ok}</Alert>
      <Button type="submit" disabled={busy} className="w-full">
        {busy ? "Đang lưu…" : storeId ? "Lưu thay đổi" : "Gửi đăng ký"}
      </Button>
    </form>
  );
}

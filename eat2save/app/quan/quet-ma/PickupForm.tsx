"use client";

import { useEffect, useRef, useState } from "react";
import { post } from "@/src/components/client-api";
import { Alert, Button } from "@/src/components/form";

type Result = { title: string; qty: number; points: number };
type Detector = { detect(src: HTMLVideoElement): Promise<{ rawValue: string }[]> };

export function PickupForm({ storeId }: { storeId: string }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [canScan, setCanScan] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => setCanScan("BarcodeDetector" in window && !!navigator.mediaDevices), []);

  async function confirm(c: string) {
    setBusy(true);
    setError("");
    setOk(null);
    const r = await post<Result>("/api/merchant/pickup", { storeId, code: c });
    setBusy(false);
    if (r.ok) {
      setOk(r.data);
      setCode("");
    } else setError(r.error);
    input.current?.focus();
  }

  async function scan() {
    setScanning(true);
    setError("");
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      const v = video.current!;
      v.srcObject = stream;
      await v.play();
      const BD = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
      const det = new BD({ formats: ["qr_code"] });
      for (let i = 0; i < 150; i++) {
        const found = await det.detect(v).catch(() => []);
        if (found[0]?.rawValue) {
          setCode(found[0].rawValue);
          await confirm(found[0].rawValue);
          break;
        }
        await new Promise((r) => setTimeout(r, 200));
      }
    } catch {
      setError("Không mở được camera. Hãy nhập mã bằng tay.");
    } finally {
      stream?.getTracks().forEach((t) => t.stop());
      setScanning(false);
    }
  }

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void confirm(code);
        }}
      >
        <label htmlFor="pickup-code" className="block text-sm font-semibold">
          Mã lấy hàng của khách (6 ký tự)
        </label>
        <input
          id="pickup-code"
          ref={input}
          autoFocus
          required
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={12}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          className="mt-1 block min-h-14 w-full rounded-xl border border-gray-400 px-3 text-center font-mono text-3xl tracking-[0.3em]"
        />
        <Button type="submit" disabled={busy || code.trim().length < 6} className="mt-3 w-full">
          {busy ? "Đang kiểm tra…" : "Xác nhận đã giao"}
        </Button>
      </form>
      {canScan && (
        <Button type="button" variant="secondary" className="mt-3 w-full" disabled={scanning} onClick={scan}>
          {scanning ? "Đang quét… đưa QR vào khung" : "📷 Quét QR bằng camera"}
        </Button>
      )}
      <video ref={video} className={scanning ? "mt-3 w-full rounded-xl" : "hidden"} muted playsInline aria-label="Khung camera quét mã QR" />
      <Alert kind="error">{error}</Alert>
      {ok && (
        <Alert kind="success">
          ✅ Đã giao {ok.qty} × {ok.title}. Khách được cộng {ok.points} điểm.
        </Alert>
      )}
    </>
  );
}

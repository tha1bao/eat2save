"use client";

import { useRef, useState, type ReactNode } from "react";

type P = { id: string; lat: number; lng: number };

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Sắp xếp theo khoảng cách nếu người dùng cho phép định vị (chỉ xử lý ở trình duyệt). */
export function DistanceSort({ stores, children }: { stores: P[]; children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const [state, setState] = useState<"idle" | "loading" | "done" | "denied">("idle");

  function sortByDistance() {
    if (!("geolocation" in navigator)) return setState("denied");
    setState("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const dist = new Map(stores.map((s) => [s.id, km(me, s)]));
        const ul = list.current;
        if (ul) {
          const items = [...ul.children] as HTMLElement[];
          items
            .sort((a, b) => (dist.get(a.dataset.dealId!) ?? 0) - (dist.get(b.dataset.dealId!) ?? 0))
            .forEach((li) => {
              const d = dist.get(li.dataset.dealId!);
              const span = li.querySelector("[data-distance]");
              if (span && d != null) span.textContent = `· ${d < 1 ? Math.round(d * 1000) + " m" : d.toFixed(1) + " km"}`;
              ul.appendChild(li);
            });
        }
        setState("done");
      },
      () => setState("denied"),
      { timeout: 8000 },
    );
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <button type="button" onClick={sortByDistance} className="min-h-11 rounded-xl border border-brand-700 bg-white px-4 text-sm font-semibold text-brand-800 hover:bg-brand-50">
          📍 Gần tôi nhất
        </button>
        <span role="status" className="text-sm text-gray-700">
          {state === "loading" ? "Đang lấy vị trí…" : state === "done" ? "Đã sắp xếp theo khoảng cách" : state === "denied" ? "Không lấy được vị trí, hiển thị theo giờ lấy" : ""}
        </span>
      </div>
      <ul ref={list} className="auto-grid" style={{ ["--min" as string]: "15rem" }}>
        {children}
      </ul>
    </>
  );
}

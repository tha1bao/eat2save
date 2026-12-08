"use client";

import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/src/components/icons";
import { chipClass } from "@/src/components/ui";
import { distanceKm, formatDistance } from "@/src/lib/rules/geo";

type P = { id: string; lat: number; lng: number };

/** Sắp xếp theo khoảng cách nếu người dùng cho phép định vị (chỉ xử lý ở trình duyệt, không gửi lên server). */
export function DistanceSort({ heading, stores, children }: { heading: string; stores: P[]; children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const [state, setState] = useState<"idle" | "loading" | "done" | "denied">("idle");

  function sortByDistance() {
    if (!("geolocation" in navigator)) return setState("denied");
    setState("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const dist = new Map(stores.map((s) => [s.id, distanceKm(me, s)]));
        const ul = list.current;
        if (ul) {
          const items = [...ul.children] as HTMLElement[];
          items
            .sort((a, b) => (dist.get(a.dataset.dealId!) ?? 0) - (dist.get(b.dataset.dealId!) ?? 0))
            .forEach((li) => {
              const d = dist.get(li.dataset.dealId!);
              const span = li.querySelector("[data-distance]");
              if (span && d != null) span.textContent = `· ${formatDistance(d)}`;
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
    <section aria-labelledby="ds-heading">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id="ds-heading" className="text-lg font-bold text-brand-900">
          {heading}
        </h2>
        <button type="button" onClick={sortByDistance} aria-pressed={state === "done"} className={chipClass(state === "done")}>
          <Icon name="pin" className="mr-1 size-4" />
          Gần tôi nhất
        </button>
      </div>
      <p role="status" className="mb-2 text-sm text-gray-700 empty:mb-0">
        {state === "loading" ? "Đang lấy vị trí…" : state === "done" ? "Đã xếp quán gần bạn lên trước" : state === "denied" ? "Không lấy được vị trí, vẫn xếp theo giờ lấy" : ""}
      </p>
      <ul ref={list} className="auto-grid" style={{ ["--min" as string]: "19rem" }}>
        {children}
      </ul>
    </section>
  );
}

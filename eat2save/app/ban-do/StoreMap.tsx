"use client";
// Bản đồ quán (MapLibre GL) + danh sách quán luôn hiện kèm (BR-37, L-20).
// Nguồn bản đồ: Goong khi có Map Key, chưa có thì OpenFreeMap (src/lib/rules/map.ts). MapLibre chỉ tải ở trình duyệt.
// Vị trí người dùng chỉ dùng ở trình duyệt, không gửi lên server.
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MlMap, Marker as MlMarker, StyleSpecification } from "maplibre-gl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { MapStore } from "@/src/lib/data/discovery";
import { distanceKm, formatDistance, type LatLng } from "@/src/lib/rules/geo";
import { OPENFREEMAP_SOURCE, mapSource, preferLocalNames, type StyleJson } from "@/src/lib/rules/map";
import { formatVnd } from "@/src/lib/rules/money";
import { STORE_TYPE_ICON, STORE_TYPE_LABEL } from "@/src/components/ui";

type MapLib = typeof import("maplibre-gl");
type Pin = { marker: MlMarker; button: HTMLButtonElement };

// Bản build cho server không cần MapLibre: điều kiện hằng số giúp bundler bỏ hẳn thư viện (~1 MB) và file worker
// của nó (~0,5 MB) khỏi Worker. MapLibre 6 tự tìm file worker cạnh file của nó – sau khi bundle thì sai đường dẫn,
// nên phải chỉ rõ URL (Vite xuất file worker thành asset cùng origin ⇒ hợp CSP worker-src 'self').
const loadMapLib: () => Promise<MapLib> = import.meta.env.SSR
  ? () => Promise.reject(new Error("Chỉ chạy ở trình duyệt"))
  : async () => {
      const [ml, worker] = await Promise.all([import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl-worker.mjs?url")]);
      ml.setWorkerUrl(worker.default);
      return ml;
    };

/** Trung tâm mặc định: khu ĐH FPT, Hòa Lạc. */
const HOA_LAC: [number, number] = [105.5269, 21.0136];

const LOCALE: Record<string, string> = {
  "Map.Title": "Bản đồ quán",
  "Marker.Title": "Vị trí quán",
  "NavigationControl.ZoomIn": "Phóng to",
  "NavigationControl.ZoomOut": "Thu nhỏ",
  "NavigationControl.ResetBearing": "Xoay bản đồ về hướng bắc",
  "Popup.Close": "Đóng",
  "AttributionControl.ToggleAttribution": "Hiện/ẩn thông tin bản quyền",
  "AttributionControl.MapFeedback": "Góp ý bản đồ",
  "CooperativeGesturesHandler.WindowsHelpText": "Giữ Ctrl và lăn chuột để phóng to, thu nhỏ bản đồ",
  "CooperativeGesturesHandler.MacHelpText": "Giữ ⌘ và lăn chuột để phóng to, thu nhỏ bản đồ",
  "CooperativeGesturesHandler.MobileHelpText": "Dùng hai ngón tay để di chuyển bản đồ",
};

/** Gắn Map Key vào request tới *.goong.io nếu style chưa kèm sẵn (tile, sprite, font). */
function withKey(url: string, key: string): string {
  try {
    const u = new URL(url);
    if ((u.hostname === "goong.io" || u.hostname.endsWith(".goong.io")) && !u.searchParams.has("api_key")) {
      u.searchParams.set("api_key", key);
      return u.toString();
    }
  } catch {
    // URL không hợp lệ: để MapLibre tự báo lỗi.
  }
  return url;
}

const dealSummary = (s: MapStore) => (s.openDeals > 0 ? `${s.openDeals} deal đang mở · từ ${formatVnd(s.minPrice ?? 0)}` : "Chưa có deal hôm nay");
const ratingText = (r: MapStore["rating"]) => (r ? `★ ${String(r.avg).replace(".", ",")} (${r.count} đánh giá)` : null);

function pinLabel(s: MapStore, recLabel: string): string {
  const parts = [s.name, STORE_TYPE_LABEL[s.type], s.openDeals > 0 ? `${s.openDeals} deal đang mở` : "chưa có deal hôm nay"];
  if (s.recommended) parts.push(recLabel);
  return parts.join(", ");
}

function span(className: string, text: string): HTMLSpanElement {
  const el = document.createElement("span");
  if (className) el.className = className;
  el.setAttribute("aria-hidden", "true");
  el.textContent = text;
  return el;
}

/** Nội dung popup dựng bằng DOM (textContent), không dùng innerHTML. */
function popupContent(s: MapStore, recLabel: string, me: LatLng | null, go: (href: string) => void): HTMLElement {
  const root = document.createElement("div");
  root.className = "text-sm leading-snug text-gray-900";
  const line = (className: string, text: string) => {
    const p = document.createElement("p");
    p.className = className;
    p.textContent = text;
    root.appendChild(p);
  };
  line("text-base font-bold", s.name);
  line("text-gray-700", `${STORE_TYPE_LABEL[s.type]} · ${s.address}`);
  line(`mt-1 font-semibold ${s.openDeals > 0 ? "text-brand-800" : "text-gray-700"}`, dealSummary(s));
  const extra = [ratingText(s.rating), me ? `cách bạn ${formatDistance(distanceKm(me, s))}` : null].filter(Boolean).join(" · ");
  if (extra) line("text-gray-700", extra);
  if (s.recommended) line("mt-1 font-semibold text-amber-900", `★ ${recLabel}`);
  const href = `/cua-hang/${s.id}`;
  const a = document.createElement("a");
  a.href = href;
  a.className = "mt-2 inline-flex min-h-11 items-center rounded-xl bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800";
  a.textContent = "Xem quán và deal";
  a.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(href);
  });
  root.appendChild(a);
  return root;
}

export function StoreMap({ stores, total, mapKey, focusId, recLabel }: { stores: MapStore[]; total: number; mapKey: string | null; focusId: string | null; recLabel: string }) {
  const router = useRouter();
  const go = useRef<(href: string) => void>(() => {});
  useEffect(() => {
    go.current = (href) => router.push(href);
  }, [router]);

  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const libRef = useRef<MapLib | null>(null);
  const pins = useRef(new Map<string, Pin>());
  /** Phần tử nhận lại focus khi đóng popup (ghim hoặc nút "Xem trên bản đồ" đã mở nó). */
  const returnFocus = useRef<HTMLElement | null>(null);
  /** Chỉ chuyển focus vào popup khi người dùng tự mở (không phải khi trang vừa tải với ?focus=). */
  const focusPopup = useRef(false);
  const [mapState, setMapState] = useState<"loading" | "ready" | "error">("loading");
  const [selected, setSelected] = useState<string | null>(focusId);
  const [me, setMe] = useState<LatLng | null>(null);
  const [geo, setGeo] = useState<"idle" | "loading" | "done" | "denied">("idle");

  // Tạo bản đồ một lần: Goong khi có Map Key, chưa có thì OpenFreeMap (style tải trước để đổi nhãn sang tên tiếng Việt).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const src = mapSource(mapKey);
    let cancelled = false;
    let map: MlMap | null = null;
    const style: Promise<string | StyleSpecification> =
      src.provider === "goong"
        ? Promise.resolve(src.styleUrl)
        : fetch(src.styleUrl)
            .then((r) => {
              if (!r.ok) throw new Error(`Không tải được style bản đồ (${r.status})`);
              return r.json() as Promise<StyleJson>;
            })
            .then((s) => preferLocalNames(s) as unknown as StyleSpecification);
    Promise.all([loadMapLib(), style])
      .then(([ml, mapStyle]) => {
        if (cancelled) return;
        libRef.current = ml;
        let loaded = false;
        map = new ml.Map({
          container: el,
          style: mapStyle,
          center: HOA_LAC,
          zoom: 13,
          attributionControl: { compact: true },
          // Điện thoại: một ngón tay vẫn cuộn trang, hai ngón mới kéo bản đồ (không kẹt cuộn).
          cooperativeGestures: window.matchMedia("(pointer: coarse)").matches,
          locale: LOCALE,
          ...(src.provider === "goong" ? { transformRequest: (url: string) => ({ url: withKey(url, src.key) }) } : {}),
        });
        map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
        map.on("load", () => {
          loaded = true;
          if (!cancelled) setMapState("ready");
        });
        map.on("error", (e) => {
          // Lỗi trước khi tải xong style/nguồn (sai key, mất mạng) ⇒ báo lỗi; lỗi lẻ một tile thì bỏ qua.
          const err = (e as { error?: { status?: number; url?: string } }).error;
          const url = err?.url ?? "";
          const fatal = err?.status === 401 || err?.status === 403 || url.includes("goong_map_web.json") || url === OPENFREEMAP_SOURCE;
          if (!loaded && fatal && !cancelled) setMapState("error");
        });
        mapRef.current = map;
      })
      .catch(() => {
        // Trình duyệt không hỗ trợ WebGL hoặc không tải được thư viện.
        if (!cancelled) setMapState("error");
      });
    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
      pins.current = new Map();
    };
  }, [mapKey]);

  // Ghim cho từng quán; căn khung nhìn theo danh sách đang lọc.
  useEffect(() => {
    const map = mapRef.current;
    const ml = libRef.current;
    if (mapState !== "ready" || !map || !ml) return;
    const created = new Map<string, Pin>();
    for (const s of stores) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "map-pin";
      if (s.openDeals === 0) button.dataset.idle = "";
      if (s.recommended) button.dataset.rec = "";
      button.setAttribute("aria-label", pinLabel(s, recLabel));
      button.setAttribute("aria-pressed", "false");
      button.appendChild(span("", STORE_TYPE_ICON[s.type]));
      if (s.openDeals > 0) button.appendChild(span("map-pin__count", String(s.openDeals)));
      if (s.recommended) button.appendChild(span("map-pin__star", "★"));
      button.addEventListener("click", (e) => {
        e.stopPropagation(); // để bản đồ không coi là bấm ra ngoài rồi đóng ngay popup vừa mở
        returnFocus.current = button;
        focusPopup.current = true;
        setSelected(s.id);
      });
      // MapLibre đặt transform lên phần tử bọc ngoài; nút bên trong giữ hiệu ứng phóng to khi chọn.
      const wrap = document.createElement("div");
      wrap.appendChild(button);
      created.set(s.id, { marker: new ml.Marker({ element: wrap }).setLngLat([s.lng, s.lat]).addTo(map), button });
    }
    pins.current = created;

    const focus = focusId ? stores.find((s) => s.id === focusId) : undefined;
    const only = stores.length === 1 ? stores[0] : undefined;
    if (focus) map.jumpTo({ center: [focus.lng, focus.lat], zoom: 16 });
    else if (only) map.jumpTo({ center: [only.lng, only.lat], zoom: 15 });
    else if (stores.length > 1) {
      const bounds = new ml.LngLatBounds();
      for (const s of stores) bounds.extend([s.lng, s.lat]);
      map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 0 });
    }
    return () => {
      for (const p of created.values()) p.marker.remove();
    };
  }, [mapState, stores, focusId, recLabel]);

  // Quán đang chọn: đánh dấu ghim + mở popup.
  useEffect(() => {
    const map = mapRef.current;
    const ml = libRef.current;
    if (mapState !== "ready" || !map || !ml) return;
    for (const [id, p] of pins.current) p.button.setAttribute("aria-pressed", String(id === selected));
    const s = selected ? stores.find((x) => x.id === selected) : undefined;
    if (!s) return;
    const popup = new ml.Popup({ offset: 26, maxWidth: "18rem", focusAfterOpen: focusPopup.current })
      .setLngLat([s.lng, s.lat])
      .setDOMContent(popupContent(s, recLabel, me, (href) => go.current(href)))
      .addTo(map);
    focusPopup.current = false;
    const onClose = () => {
      // Người dùng đóng (nút ✕ hoặc bấm ra ngoài bản đồ).
      setSelected((cur) => (cur === s.id ? null : cur));
      const active = document.activeElement;
      if (!active || active === document.body) returnFocus.current?.focus({ preventScroll: true });
    };
    popup.on("close", onClose);
    return () => {
      const hadFocus = popup.getElement()?.contains(document.activeElement) ?? false;
      popup.off("close", onClose);
      popup.remove();
      if (hadFocus) returnFocus.current?.focus({ preventScroll: true });
    };
  }, [mapState, selected, stores, me, recLabel]);

  // Chấm "vị trí của tôi".
  useEffect(() => {
    const map = mapRef.current;
    const ml = libRef.current;
    if (mapState !== "ready" || !map || !ml || !me) return;
    const dot = document.createElement("div");
    dot.className = "map-me";
    dot.setAttribute("role", "img");
    dot.setAttribute("aria-label", "Vị trí của bạn");
    const marker = new ml.Marker({ element: dot }).setLngLat([me.lng, me.lat]).addTo(map);
    map.easeTo({ center: [me.lng, me.lat], zoom: Math.max(map.getZoom(), 14) });
    return () => {
      marker.remove();
    };
  }, [mapState, me]);

  const rows = useMemo(() => {
    const list = stores.map((s) => ({ s, km: me ? distanceKm(me, s) : null }));
    return me ? list.sort((a, b) => (a.km ?? 0) - (b.km ?? 0)) : list;
  }, [stores, me]);

  function locate() {
    if (!("geolocation" in navigator)) return setGeo("denied");
    setGeo("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeo("done");
      },
      () => setGeo("denied"),
      { timeout: 8000, maximumAge: 60_000 },
    );
  }

  function showOnMap(s: MapStore, button: HTMLButtonElement) {
    const map = mapRef.current;
    if (!map) return;
    returnFocus.current = button;
    focusPopup.current = true;
    setSelected(s.id);
    map.flyTo({ center: [s.lng, s.lat], zoom: Math.max(map.getZoom(), 15) });
  }

  function onMapKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape" && selected) {
      e.stopPropagation();
      setSelected(null);
    }
  }

  return (
    <>
      {/* Không có quán nào để xếp thì không xin quyền vị trí. */}
      {stores.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <button type="button" onClick={locate} className="min-h-11 rounded-xl border border-brand-700 bg-white px-4 text-sm font-semibold text-brand-800 hover:bg-brand-50">
            <span aria-hidden="true">📍</span> Gần tôi nhất
          </button>
          <span role="status" className="text-sm text-gray-700">
            {geo === "loading" ? "Đang lấy vị trí…" : geo === "done" ? "Đã xếp quán gần bạn lên trước" : geo === "denied" ? "Không lấy được vị trí của bạn" : ""}
          </span>
        </div>
      )}
      {mapState !== "error" && (
        <ul aria-label="Chú thích bản đồ" className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-800">
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block size-3.5 rounded-full border-[3px] border-brand-700 bg-white" />
            Có deal (số trên ghim = số deal)
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block size-3.5 rounded-full border-[3px] border-gray-500 bg-white" />
            Chưa có deal
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block size-3.5 rounded-full border-[3px] border-amber-700 bg-amber-100" />★ {recLabel}
          </li>
        </ul>
      )}

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6">
        <div className="relative min-w-0 lg:sticky lg:top-20">
          <a href="#danh-sach-quan" className="skip-inline">
            Bỏ qua bản đồ, tới danh sách quán
          </a>
          <div className="relative" onKeyDown={onMapKeyDown}>
            <div ref={box} className="store-map h-[55dvh] min-h-72 w-full overflow-hidden rounded-2xl border border-green-100 bg-brand-50 lg:h-[calc(100dvh-7rem)]" />
            {mapState === "loading" && (
              <p role="status" className="pointer-events-none absolute inset-x-0 top-3 mx-auto w-fit rounded-full bg-white px-3 py-1 text-sm font-medium text-gray-800 shadow">
                Đang tải bản đồ…
              </p>
            )}
            {mapState === "error" && (
              <div role="alert" className="absolute inset-0 grid place-items-center rounded-2xl bg-white/95 p-6 text-center text-gray-900">
                Không tải được bản đồ lúc này. Danh sách quán bên dưới vẫn dùng bình thường.
              </div>
            )}
          </div>
        </div>

        <section id="danh-sach-quan" tabIndex={-1} aria-labelledby="ds-quan" className="mt-5 min-w-0 lg:mt-0">
          <h2 id="ds-quan" className="mb-2 text-lg font-bold text-brand-900">
            {stores.length} quán{me ? " · gần bạn trước" : ""}
          </h2>
          {stores.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-green-300 bg-white p-6 text-center text-gray-700">
              {total === 0 ? (
                "Khi có quán tham gia, bạn sẽ thấy ở đây."
              ) : (
                <>
                  Không tìm thấy quán phù hợp.{" "}
                  <Link href="/ban-do" className="font-semibold text-brand-800 underline">
                    Xem tất cả quán
                  </Link>
                </>
              )}
            </p>
          ) : (
            <ul className="grid gap-3">
              {rows.map(({ s, km }) => {
                const meta = [ratingText(s.rating), km != null ? `cách bạn ${formatDistance(km)}` : null].filter(Boolean).join(" · ");
                return (
                  <li key={s.id}>
                    <article
                      aria-labelledby={`quan-${s.id}`}
                      className={`rounded-2xl border bg-white p-3.5 shadow-sm ${selected === s.id ? "border-brand-700 ring-2 ring-brand-700" : "border-green-100"}`}
                    >
                      <div className="flex items-start gap-3">
                        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-100 text-xl">
                          {STORE_TYPE_ICON[s.type]}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 id={`quan-${s.id}`} className="font-bold leading-snug text-gray-900">
                            <Link href={`/cua-hang/${s.id}`} className="underline-offset-2 hover:underline">
                              {s.name}
                            </Link>
                          </h3>
                          <p className="text-sm text-gray-700">
                            {STORE_TYPE_LABEL[s.type]} · {s.address}
                          </p>
                          <p className={`text-sm font-semibold ${s.openDeals > 0 ? "text-brand-800" : "text-gray-700"}`}>{dealSummary(s)}</p>
                          {meta && <p className="text-sm text-gray-700">{meta}</p>}
                          {s.recommended && (
                            <p className="mt-1">
                              <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">★ {recLabel}</span>
                            </p>
                          )}
                        </div>
                      </div>
                      {mapState === "ready" && (
                        <button
                          type="button"
                          onClick={(e) => showOnMap(s, e.currentTarget)}
                          className="mt-2 min-h-11 w-full rounded-xl border border-brand-700 bg-white px-3 text-sm font-semibold text-brand-800 hover:bg-brand-50 sm:w-auto"
                        >
                          <span aria-hidden="true">📍</span> Xem trên bản đồ<span className="sr-only">: {s.name}</span>
                        </button>
                      )}
                    </article>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

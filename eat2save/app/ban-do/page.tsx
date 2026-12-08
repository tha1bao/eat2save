// BR-36, BR-37: bản đồ & tìm quán. Ai cũng xem được; quán gắn ★ theo gợi ý BR-39.
import type { Metadata } from "next";
import Link from "next/link";
import { listMapStores } from "@/src/lib/data/discovery";
import { storeSearchSchema } from "@/src/lib/schemas";
import { getDb, getEnv } from "@/src/lib/server/context";
import { pageActor } from "@/src/lib/server/page";
import { Page, STORE_TYPE_LABEL, chipClass } from "@/src/components/ui";
import { StoreMap } from "./StoreMap";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bản đồ quán",
  description: "Tìm tiệm bánh, quán cà phê, quán cơm đang có deal giảm giá quanh Hòa Lạc trên bản đồ.",
};

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function MapPage({ searchParams }: { searchParams: SP }) {
  const raw = await searchParams;
  const parsed = storeSearchSchema.safeParse(Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "string" && v !== "")));
  const filter = parsed.success ? parsed.data : {};
  const actor = await pageActor().catch(() => null);
  const { stores, total, mode } = await listMapStores(getDb(), actor, { q: filter.q, type: filter.type, open: filter.open }, Date.now());
  // Map Key của Goong là khóa công khai phía trình duyệt (giới hạn theo domain ở trang Goong). Thiếu ⇒ bản đồ OpenFreeMap (BR-37).
  const mapKey = String(getEnv().GOONG_MAPTILES_KEY ?? "").trim() || null;
  const recLabel = mode === "personal" ? "Gợi ý cho bạn" : "Đang được đặt nhiều";
  const filtering = Boolean(filter.q || filter.type || filter.open);

  const link = (patch: Record<string, string | undefined>) => {
    const merged: Record<string, string | undefined> = { q: filter.q, type: filter.type, open: filter.open, ...patch };
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/ban-do?${s}` : "/ban-do";
  };

  return (
    <Page title="Bản đồ quán">
      <p className="-mt-2 mb-3 text-gray-700">
        {total === 0 ? (
          "Chưa có quán nào trên Eat2Save."
        ) : (
          <>
            {filtering ? `Tìm thấy ${stores.length}/${total} quán. ` : `${total} quán quanh Hòa Lạc. `}
            {mode === "personal" ? (
              <>
                Quán gắn ★ được gợi ý theo lượt xem và đơn của bạn (
                <Link href="/tai-khoan#goi-y" className="font-semibold text-brand-800 underline">
                  tắt gợi ý
                </Link>
                ).
              </>
            ) : (
              "Quán gắn ★ đang được đặt nhiều."
            )}
          </>
        )}
      </p>

      <form action="/ban-do" method="get" role="search" className="mb-3 flex gap-2">
        <label htmlFor="q" className="sr-only">
          Tìm quán theo tên, món hoặc địa chỉ
        </label>
        <input
          id="q"
          name="q"
          type="search"
          maxLength={60}
          defaultValue={filter.q ?? ""}
          placeholder="Tên quán, món, địa chỉ…"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-gray-400 bg-white px-3"
        />
        {filter.type && <input type="hidden" name="type" value={filter.type} />}
        {filter.open && <input type="hidden" name="open" value="1" />}
        <button className="min-h-11 shrink-0 rounded-xl bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800">Tìm</button>
      </form>

      <nav aria-label="Lọc quán" className="no-scrollbar relative -mx-3 mb-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <Link href={link({ type: undefined })} className={chipClass(!filter.type)} aria-current={!filter.type ? "page" : undefined}>
          Tất cả
        </Link>
        {(["bakery", "cafe", "rice"] as const).map((t) => (
          <Link key={t} href={link({ type: t })} className={chipClass(filter.type === t)} aria-current={filter.type === t ? "page" : undefined}>
            {STORE_TYPE_LABEL[t]}
          </Link>
        ))}
        <Link href={link({ open: filter.open ? undefined : "1" })} className={chipClass(Boolean(filter.open))} aria-current={filter.open ? "page" : undefined}>
          Đang có deal
        </Link>
      </nav>

      <StoreMap stores={stores} total={total} mapKey={mapKey} focusId={filter.focus ?? null} recLabel={recLabel} />
    </Page>
  );
}

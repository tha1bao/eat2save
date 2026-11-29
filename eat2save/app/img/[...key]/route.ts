import { IMAGE_KEY_RE } from "@/src/lib/rules/upload";
import { getActor } from "@/src/lib/server/auth";
import { getEnv } from "@/src/lib/server/context";

// Phục vụ ảnh từ R2. Ảnh món/quán công khai; ảnh khiếu nại chỉ admin xem được.
export async function GET(req: Request, ctx: { params: Promise<{ key: string[] }> | { key: string[] } }) {
  const { key } = await ctx.params;
  const k = key.join("/");
  if (!IMAGE_KEY_RE.test(k)) return new Response("Not found", { status: 404 });
  const isPrivate = k.startsWith("complaint/");
  if (isPrivate) {
    const actor = await getActor(req.headers);
    if (actor?.role !== "admin") return new Response("Not found", { status: 404 });
  }
  const obj = await getEnv().IMAGES.get(k);
  if (!obj) return new Response("Not found", { status: 404 });
  return new Response(obj.body, {
    headers: {
      "content-type": obj.httpMetadata?.contentType ?? "application/octet-stream",
      "cache-control": isPrivate ? "private, no-store" : "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}

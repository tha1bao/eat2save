// Tiện ích cho server component: lấy người đăng nhập, chặn theo vai trò (kiểm ở server – L-04).
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Actor } from "../data/common";
import type { Role } from "../rules/roles";
import { getActor } from "./auth";

/**
 * Người đang đăng nhập của request hiện tại. Bọc `cache()` để layout và trang (cùng một request)
 * chỉ đọc phiên từ D1 một lần thay vì 2–3 lần.
 */
export const pageActor = cache(async (): Promise<Actor | null> => getActor(new Headers(await headers())));

export async function requirePageActor(next: string): Promise<Actor> {
  const a = await pageActor();
  if (!a) redirect(`/dang-nhap?next=${encodeURIComponent(next)}`);
  return a;
}

export async function requirePageRole(role: Role, next: string): Promise<Actor> {
  const a = await requirePageActor(next);
  if (a.role !== role) redirect(role === "merchant" ? "/quan/dang-ky" : "/");
  return a;
}

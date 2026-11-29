import type { Role } from "../rules/roles";

/** Người đang đăng nhập (đã xác thực ở server). */
export type Actor = {
  id: string;
  email: string;
  name: string;
  role: Role;
  emailVerified: boolean;
};

/** Lỗi nghiệp vụ có mã HTTP và thông báo tiếng Việt. */
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (what = "Không tìm thấy") => new AppError(404, what, "not_found");
export const forbidden = () => new AppError(403, "Bạn không có quyền thực hiện thao tác này", "forbidden");
export const unauthorized = () => new AppError(401, "Vui lòng đăng nhập", "unauthorized");
export const badRequest = (msg: string) => new AppError(400, msg, "bad_request");
export const conflict = (msg: string) => new AppError(409, msg, "conflict");

export function requireActor(actor: Actor | null): Actor {
  if (!actor) throw unauthorized();
  return actor;
}

/** L-04: kiểm vai trò ở server. */
export function requireRole(actor: Actor | null, role: Role): Actor {
  const a = requireActor(actor);
  if (a.role !== role) throw forbidden();
  return a;
}

export function newId(): string {
  return crypto.randomUUID();
}

/** Số dòng bị ảnh hưởng của một câu UPDATE/INSERT qua D1. */
export function changes(result: unknown): number {
  const r = result as { meta?: { changes?: number } } | undefined;
  return r?.meta?.changes ?? 0;
}

export type Role = "customer" | "merchant" | "admin";

export function parseAdminEmails(raw: string | undefined | null): string[] {
  return (raw ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * BR-01: mỗi tài khoản đúng một vai trò; mặc định customer.
 * admin chỉ khi email ∈ ADMIN_EMAILS và đã xác minh email.
 */
export function resolveRole(
  user: { email: string; emailVerified: boolean; role: Role | null | undefined },
  adminEmails: string[],
): Role {
  const isAdminEmail = adminEmails.includes(user.email.trim().toLowerCase());
  if (isAdminEmail && user.emailVerified) return "admin";
  if (user.role === "merchant") return "merchant";
  return "customer";
}

/** BR-03: đặt đơn cần đăng nhập + đã xác minh email + là khách. */
export function canPlaceOrder(user: { role: Role; emailVerified: boolean } | null): boolean {
  return !!user && user.role === "customer" && user.emailVerified;
}

/** BR-02 / L-04: kiểm vai trò ở server. */
export function hasRole(user: { role: Role } | null, role: Role): boolean {
  return !!user && user.role === role;
}

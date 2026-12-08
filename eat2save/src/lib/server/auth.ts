// Better Auth – tạo instance theo từng request (binding D1 chỉ có trong request).
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import { schema } from "../../db/client";
import type { Actor } from "../data/common";
import { resetPassword, verifyEmail } from "../email/templates";
import { normalizeDisplayName } from "../rules/profile";
import { generateReferralCode } from "../rules/referral";
import { parseAdminEmails, resolveRole, type Role } from "../rules/roles";
import { appUrl, emailLoginEnabled, getDb, getEnv, googleLoginEnabled, sendEmail } from "./context";

export function createAuth() {
  const env = getEnv();
  const db = getDb();
  const baseURL = String(env.BETTER_AUTH_URL || env.APP_URL);
  const secure = baseURL.startsWith("https://");
  const emailLogin = emailLoginEnabled();
  const google = googleLoginEnabled()
    ? { google: { clientId: String(env.GOOGLE_CLIENT_ID), clientSecret: String(env.GOOGLE_CLIENT_SECRET) } }
    : undefined;

  return betterAuth({
    appName: "Eat2Save",
    baseURL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [String(env.APP_URL)],
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification },
    }),
    emailAndPassword: {
      // BR-41: chưa gửi được thư (chưa có EMAIL_FROM_DOMAIN, không phải local) ⇒ tắt hẳn ở server
      // đăng ký/đăng nhập bằng email (Better Auth trả 400) và quên mật khẩu (không có sendResetPassword
      // ⇒ RESET_PASSWORD_DISABLED); chỉ còn Google. Cấu hình domain xong là tự mở lại.
      enabled: emailLogin,
      requireEmailVerification: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      // Đổi mật khẩu qua link quên mật khẩu ⇒ đăng xuất mọi phiên cũ (phòng khi tài khoản đã bị lộ).
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: emailLogin
        ? async ({ user, url }) => {
            await sendEmail(db, resetPassword(user.email, url));
          }
        : undefined,
    },
    emailVerification: {
      sendOnSignUp: true,
      // Đăng nhập khi chưa xác minh ⇒ gửi lại link (form đăng nhập báo "đã gửi lại email xác minh").
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        await sendEmail(db, verifyEmail(user.email, url));
      },
    },
    socialProviders: google,
    user: {
      additionalFields: {
        role: { type: "string", required: false, defaultValue: "customer", input: false },
        phone: { type: "string", required: false, input: false },
        referralCode: { type: "string", required: false, input: false },
        referredBy: { type: "string", required: false, input: false },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const name = normalizeDisplayName(user.name);
            if (!name) throw new APIError("BAD_REQUEST", { message: "Vui lòng nhập họ tên" });
            return { data: { ...user, name, role: "customer", referralCode: generateReferralCode() } };
          },
        },
      },
    },
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    // Rate limit tự làm ở route (bảng D1, theo cf-connecting-ip) – BR-04.
    rateLimit: { enabled: false },
    advanced: {
      useSecureCookies: secure,
      defaultCookieAttributes: { httpOnly: true, secure, sameSite: "lax" },
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
  });
}

/** Người đang đăng nhập + vai trò đã chuẩn hóa theo BR-01 (kiểm ở server). */
export async function getActor(headers: Headers): Promise<Actor | null> {
  // Không bật cookie cache nên getSession luôn đọc user mới nhất từ D1 (gồm cả field role) –
  // dùng luôn kết quả này, không SELECT user lần nữa.
  const session = await createAuth()
    .api.getSession({ headers })
    .catch(() => null);
  if (!session) return null;
  const u = session.user;
  const current = (u.role ?? "customer") as Role;
  const role = resolveRole({ email: u.email, emailVerified: u.emailVerified, role: current }, parseAdminEmails(getEnv().ADMIN_EMAILS));
  if (role !== current) {
    // admin mất quyền (không còn trong ADMIN_EMAILS) trở về customer
    await getDb().update(schema.user).set({ role }).where(eq(schema.user.id, u.id)).run();
  }
  return { id: u.id, email: u.email, name: u.name, role, emailVerified: u.emailVerified };
}

export { appUrl };

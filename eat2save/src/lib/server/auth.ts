// Better Auth – tạo instance theo từng request (binding D1 chỉ có trong request).
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { schema } from "../../db/client";
import type { Actor } from "../data/common";
import { resetPassword, verifyEmail } from "../email/templates";
import { generateReferralCode } from "../rules/referral";
import { parseAdminEmails, resolveRole, type Role } from "../rules/roles";
import { appUrl, getDb, getEnv, sendEmail } from "./context";

export function createAuth() {
  const env = getEnv();
  const db = getDb();
  const baseURL = String(env.BETTER_AUTH_URL || env.APP_URL);
  const secure = baseURL.startsWith("https://");
  const google =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
      : undefined;

  return betterAuth({
    appName: "EatTwoSave",
    baseURL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [String(env.APP_URL)],
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification },
    }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      sendResetPassword: async ({ user, url }) => {
        await sendEmail(db, resetPassword(user.email, url));
      },
    },
    emailVerification: {
      sendOnSignUp: true,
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
          before: async (user) => ({ data: { ...user, role: "customer", referralCode: generateReferralCode() } }),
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
  const auth = createAuth();
  const session = await auth.api.getSession({ headers }).catch(() => null);
  if (!session) return null;
  const db = getDb();
  const row = await db.select().from(schema.user).where(eq(schema.user.id, session.user.id)).get();
  if (!row) return null;
  const role = resolveRole({ email: row.email, emailVerified: row.emailVerified, role: row.role as Role }, parseAdminEmails(getEnv().ADMIN_EMAILS));
  if (role !== row.role) {
    // admin mất quyền (không còn trong ADMIN_EMAILS) trở về customer
    await db.update(schema.user).set({ role }).where(eq(schema.user.id, row.id)).run();
  }
  return { id: row.id, email: row.email, name: row.name, role, emailVerified: row.emailVerified };
}

export { appUrl };

import { defineConfig } from "drizzle-kit";

// Chỉ dùng để sinh SQL migration; áp dụng bằng `wrangler d1 migrations apply`.
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./migrations",
});

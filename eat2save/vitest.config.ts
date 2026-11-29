import { defineConfig } from "vitest/config";

// Cấu hình riêng cho test (không nạp plugin vinext/cloudflare).
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    pool: "forks",
  },
});

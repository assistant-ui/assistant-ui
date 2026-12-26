import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["app/**/*.test.ts"],
    coverage: {
      include: ["app/api/**/*.ts", "lib/chatRequest.ts"],
    },
  },
});

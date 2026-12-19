import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["bench/**/*.test.tsx"], testTimeout: 120_000 },
});

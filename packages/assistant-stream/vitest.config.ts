import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/core/serialization/__tests__/**"],
      thresholds: {
        lines: 91,
        functions: 91,
        branches: 85,
        statements: 89,
        autoUpdate: (threshold, previous) =>
          Math.max(previous, Math.floor(threshold) - 1),
      },
    },
    environment: "node",
    include: ["src/**/*.test.ts"],
    globals: true,
    env: { AI_PEER_MAJOR: "7", IOREDIS_PEER_MAJOR: "6", REDIS_PEER_MAJOR: "6" },
  },
});

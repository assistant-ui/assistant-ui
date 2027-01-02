import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [{ find: /^statewire(\/.*)?$/, replacement: "statewire-v038$1" }],
  },
  test: { include: ["src/stream/statewire.test.ts"] },
});

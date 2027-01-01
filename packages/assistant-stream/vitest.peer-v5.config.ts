import { fileURLToPath } from "node:url";
import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vitest.config";

export default mergeConfig(
  {
    ...base,
    test: {
      ...base.test,
      include: ["src/resumable/**/*.test.ts"],
    },
  },
  defineConfig({
    test: { env: { IOREDIS_PEER_MAJOR: "5", REDIS_PEER_MAJOR: "5" } },
    resolve: {
      alias: [
        {
          find: /^ioredis$/,
          replacement: fileURLToPath(
            new URL("./node_modules/ioredis-v5", import.meta.url),
          ),
        },
        {
          find: /^ioredis\/(.*)$/,
          replacement: fileURLToPath(
            new URL("./node_modules/ioredis-v5/$1", import.meta.url),
          ),
        },
        {
          find: /^redis$/,
          replacement: fileURLToPath(
            new URL("./node_modules/redis-v5", import.meta.url),
          ),
        },
        {
          find: /^redis\/(.*)$/,
          replacement: fileURLToPath(
            new URL("./node_modules/redis-v5/$1", import.meta.url),
          ),
        },
      ],
    },
  }),
);

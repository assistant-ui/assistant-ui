import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const packageRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/__tests__/**"],
      thresholds: {
        lines: 93,
        functions: 85,
        branches: 85,
        statements: 93,
        autoUpdate: (threshold, previous) =>
          Math.max(previous, Math.floor(threshold) - 1),
      },
    },
    projects: [
      {
        test: {
          name: "dev",
          environment: "node",
          include: ["src/**/*.test.{ts,tsx}"],
          exclude: ["src/**/*.react-server.test.ts"],
          globals: true,
        },
      },
      {
        // Loads React's own react-server build, which has no createContext,
        // useState, useRef, useEffect, useContext or useInsertionEffect.
        ssr: {
          resolve: {
            conditions: ["react-server"],
          },
        },
        // As in the build, tap's modules import `react` through the react
        // shim, and only the shim itself imports React.
        plugins: [
          {
            name: "tap-react-shim",
            enforce: "pre",
            resolveId(source, importer) {
              if (
                source === "react" &&
                importer?.startsWith(resolve(packageRoot, "src")) &&
                !importer.startsWith(resolve(packageRoot, "src/react-shim"))
              ) {
                return resolve(packageRoot, "src/react-shim/index.ts");
              }
              return null;
            },
          },
        ],
        test: {
          name: "react-server",
          environment: "node",
          include: ["src/**/*.react-server.test.ts"],
          globals: true,
        },
      },
      {
        // Proves the react-free path: `react` resolves to the standalone shim,
        // so these tests fail if real React sneaks back into the shim's graph.
        resolve: {
          alias: [
            {
              find: /^react\/compiler-runtime$/,
              replacement: resolve(
                packageRoot,
                "src/standalone-shim/compiler-runtime.ts",
              ),
            },
            {
              find: /^react$/,
              replacement: resolve(packageRoot, "src/standalone-shim/index.ts"),
            },
          ],
        },
        test: {
          name: "standalone",
          environment: "node",
          include: ["src/__tests__/**/*.e2e.ts"],
          benchmark: { include: [] },
          globals: true,
        },
      },
      {
        // Runs the differential parity suite against the production React
        // build with tap's dev-mode (strict emulation) compiled out.
        test: {
          name: "prod",
          environment: "jsdom",
          include: ["src/__tests__/parity/*.test.{ts,tsx}"],
          globals: true,
          env: { NODE_ENV: "production" },
          server: {
            deps: {
              // The host benchmark imports the built package; serve dist as a
              // plain Node module so vitest's evaluator doesn't skew numbers.
              external: [/packages\/tap\/dist\//],
            },
          },
        },
      },
    ],
  },
});

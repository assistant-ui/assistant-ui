/// <reference types="node" />
import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { collectRuntimeImports } from "../../../../scripts/lib/runtime-imports";

const SRC_DIR = resolve(__dirname, "..");

const FORBIDDEN_MODULE =
  /^(?:react(?:-dom)?(?:-v18)?|react-native(?:-web)?|react-compiler-runtime|@assistant-ui\/(?:tap|store|core\/react))(?:\/|$)/;

const STORE_ALLOWED_REACT_NAMES = new Set([
  "useState",
  "useReducer",
  "useRef",
  "useMemo",
  "useCallback",
  "useEffect",
  "useLayoutEffect",
  "useInsertionEffect",
  "useEffectEvent",
  "useSyncExternalStore",
  "useDebugValue",
  "useId",
  "use",
  "useContext",
  "createContext",
]);

function resolveRelative(fromFile: string, spec: string): string | null {
  if (!spec.startsWith(".")) return null;
  const base = resolve(dirname(fromFile), spec);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, "index.ts"),
    join(base, "index.tsx"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

function walkFrom(entry: string): { forbidden: string[]; jsxFiles: string[] } {
  const visited = new Set<string>();
  const queue = [entry];
  const forbidden: string[] = [];

  while (queue.length > 0) {
    const file = queue.pop()!;
    if (visited.has(file)) continue;
    visited.add(file);

    if (file.endsWith(".tsx")) continue;
    for (const { spec } of collectRuntimeImports(file)) {
      if (FORBIDDEN_MODULE.test(spec)) {
        forbidden.push(`${relative(SRC_DIR, file)} imports "${spec}"`);
        continue;
      }
      const resolved = resolveRelative(file, spec);
      if (resolved && !visited.has(resolved)) {
        queue.push(resolved);
      }
    }
  }

  const jsxFiles = [...visited]
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => relative(SRC_DIR, file));

  return { forbidden, jsxFiles };
}

describe("framework neutral boundary", () => {
  it("finds runtime imports after another statement on the same line", () => {
    const imports = collectRuntimeImports(
      "fixture.ts",
      `
      import type { ReactNode } from "react"; import "react-dom/client";
      export { type Root, createRoot as mount } from "react-dom/client";
      type Client = typeof import("@assistant-ui/store/client");
      const load = () => import("@assistant-ui/store/internal");
    `,
    );
    expect(imports).toEqual([
      { spec: "react-dom/client", names: [] },
      { spec: "react-dom/client", names: ["createRoot"] },
      { spec: "@assistant-ui/store/internal", names: [] },
    ]);
  });

  it("distinguishes runtime imports from examples in emitted JavaScript", () => {
    const imports = collectRuntimeImports(
      "fixture.js",
      `
      const example = 'from "react"'; // import "react/compiler-runtime";
      const load = () => import(/* lazy */
        "react/jsx-runtime"
      );
      require("react");
    `,
    );
    expect(imports.map(({ spec }) => spec)).toEqual([
      "react/jsx-runtime",
      "react",
    ]);
  });

  it("retains module dependencies from inline type-only imports and re-exports", () => {
    const imports = collectRuntimeImports(
      "fixture.ts",
      `
      import { type ReactNode } from "react";
      export { type Root } from "react-dom/client";
      import type { AssistantClient } from "@assistant-ui/store/client";
      export type { AssistantState } from "@assistant-ui/store";
    `,
    );
    expect(imports.filter(({ spec }) => FORBIDDEN_MODULE.test(spec))).toEqual([
      { spec: "react", names: [] },
      { spec: "react-dom/client", names: [] },
    ]);
  });

  it.each(["index.ts", "internal.ts"])(
    "%s has a framework-neutral runtime import graph",
    (entry) => {
      const { forbidden, jsxFiles } = walkFrom(resolve(SRC_DIR, entry));
      expect(forbidden).toEqual([]);
      expect(jsxFiles).toEqual([]);
    },
  );

  it("loads the built internal entry without React installed", () => {
    const result = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "--eval",
        `
          import { registerHooks } from "node:module";
          registerHooks({
            resolve(specifier, context, nextResolve) {
              if (${FORBIDDEN_MODULE}.test(specifier)) {
                throw new Error(context.parentURL + " imports " + specifier);
              }
              return nextResolve(specifier, context);
            },
          });
          await import("@assistant-ui/core/internal");
        `,
      ],
      { cwd: SRC_DIR, encoding: "utf8" },
    );
    expect(result.status, result.stderr).toBe(0);
  });

  it("the store entry graphs stay hostable inside a tap root", () => {
    const violations: string[] = [];
    const jsxFiles: string[] = [];
    const visited = new Set<string>();
    const pending = [
      resolve(SRC_DIR, "store/index.ts"),
      resolve(SRC_DIR, "store/internal.ts"),
    ];

    // Walks the runtime graph only: type-only imports are erased at build, so
    // they neither carry runtime dependencies nor get traversed. This is also
    // why type imports may keep using the @assistant-ui/store barrel: the
    // augmentations target that specifier, and splitting types across entries
    // would fork the ScopeRegistry seen by src-mapped consumers.
    while (pending.length > 0) {
      const file = pending.pop()!;
      if (visited.has(file)) continue;
      visited.add(file);
      if (file.endsWith(".tsx")) jsxFiles.push(relative(SRC_DIR, file));

      for (const { spec, names } of collectRuntimeImports(file)) {
        if (spec === "react/jsx-runtime") {
          violations.push(
            `${relative(SRC_DIR, file)} imports "react/jsx-runtime"`,
          );
        }
        if (spec === "@assistant-ui/store") {
          violations.push(
            `${relative(SRC_DIR, file)} value-imports the "@assistant-ui/store" barrel; use "@assistant-ui/store/client"`,
          );
        }
        if (spec === "react") {
          for (const name of names) {
            if (!STORE_ALLOWED_REACT_NAMES.has(name)) {
              violations.push(
                `${relative(SRC_DIR, file)} imports "${name}" from "react"`,
              );
            }
          }
        }
        const resolved = resolveRelative(file, spec);
        if (resolved && !visited.has(resolved)) pending.push(resolved);
      }
    }

    expect(
      violations,
      `The store entry graphs run inside tap roots on every framework, so they may ` +
        `only use react names the tap shim dispatches, never react/jsx-runtime, and ` +
        `never the @assistant-ui/store barrel (whose module scope requires React).\n` +
        `Violations:\n` +
        violations.map((f) => `  - ${f}`).join("\n"),
    ).toEqual([]);
    expect(
      jsxFiles,
      `The JSX transform injects react/jsx-runtime at build time, so the store entry graphs must not contain .tsx files:\n` +
        jsxFiles.map((f) => `  - ${f}`).join("\n"),
    ).toEqual([]);
  });
});

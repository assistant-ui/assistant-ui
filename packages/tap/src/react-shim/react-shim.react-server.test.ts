import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import React from "react";
import { describe, expect, it } from "vitest";

// A Server Components runtime (a Next.js route handler) loads React's
// react-server build, which has no createContext, useState, useRef, useEffect,
// useContext or useInsertionEffect. This loads the built package in Node with
// that condition: Node, unlike vitest's module interop, refuses to link a
// missing named import, and only the build points tap's `react` imports at the
// shim. turbo builds tap before its tests; run `pnpm build` first otherwise.
// React 18's react-server build throws on import, so there is nothing to run
// there on React 18.
const onReact18 = React.version.startsWith("18.");
const packageRoot = fileURLToPath(new URL("../..", import.meta.url));

const script = `
import React from "react";
import { createTapRoot, useContextProvider } from "@assistant-ui/tap";
import * as shim from "@assistant-ui/tap/react-shim";

const missing = [
  "createContext",
  "useState",
  "useRef",
  "useEffect",
  "useContext",
  "useInsertionEffect",
].filter((name) => React[name] === undefined);

const context = shim.createContext("default");
const ran = new Set();
const root = createTapRoot(function Root() {
  const [count] = shim.useState(1);
  const ref = shim.useRef("ref");
  const read = shim.useEffectEvent(() => ref.current);
  shim.useInsertionEffect(() => {
    ran.add("insertion effect");
  }, []);
  shim.useEffect(() => {
    ran.add("effect");
  }, []);
  return {
    count,
    read,
    fallback: shim.useContext(context),
    provided: useContextProvider(context, "provided", () => shim.use(context)),
  };
});

const { read, ...value } = root.getValue();
console.log(JSON.stringify({ missing, ...value, read: read(), ran: [...ran] }));
root.unmount();
`;

describe.skipIf(onReact18)(
  "react shim under React's react-server build",
  () => {
    it("routes tap's hooks and context reads to tap", () => {
      expect(
        existsSync(`${packageRoot}/dist/react-shim/index.js`),
        "build tap first: pnpm build",
      ).toBe(true);

      const output = execFileSync(
        process.execPath,
        ["--conditions", "react-server", "--input-type=module", "-e", script],
        { cwd: packageRoot, encoding: "utf8" },
      );

      expect(JSON.parse(output)).toEqual({
        missing: [
          "createContext",
          "useState",
          "useRef",
          "useEffect",
          "useContext",
          "useInsertionEffect",
        ],
        count: 1,
        fallback: "default",
        provided: "provided",
        read: "ref",
        ran: ["insertion effect", "effect"],
      });
    });
  },
);

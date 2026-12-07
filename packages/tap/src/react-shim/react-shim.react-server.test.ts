import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import React from "react";
import { describe, expect, it } from "vitest";
import { createTapRoot } from "../core/createTapRoot";
import { useContextProvider } from "../core/context";
import * as shim from "./index";

// The "react-server" vitest project resolves `react` with the react-server
// condition, as a Server Components runtime (a Next.js route handler) does.
// React 18's react-server build throws on import, so there is nothing to run
// there on React 18.
const onReact18 = React.version.startsWith("18.");
const packageRoot = fileURLToPath(new URL("../..", import.meta.url));

describe.skipIf(onReact18)(
  "react shim under React's react-server build",
  () => {
    it("runs against React's real react-server build", () => {
      const missing = [
        "createContext",
        "useState",
        "useRef",
        "useEffect",
        "useContext",
        "useInsertionEffect",
      ].filter(
        (name) => (React as Record<string, unknown>)[name] === undefined,
      );
      expect(missing).toHaveLength(6);
    });

    it("makes a context tap reads, and routes tap's hooks to tap", () => {
      const context = shim.createContext("default");
      const ran = new Set<string>();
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
          provided: useContextProvider(context, "provided", () =>
            shim.use(context),
          ),
        };
      });

      const { read, ...value } = root.getValue();
      expect(value).toEqual({
        count: 1,
        fallback: "default",
        provided: "provided",
      });
      expect(read()).toBe("ref");
      expect([...ran]).toEqual(["insertion effect", "effect"]);
      root.unmount();
    });

    // Vitest's module interop reads a missing named import as undefined, while
    // Node refuses to link it, so this loads the built shim in Node itself.
    // turbo builds tap before its tests; run `pnpm build` first otherwise.
    it("loads the built shim in Node with --conditions react-server", () => {
      expect(
        existsSync(`${packageRoot}/dist/react-shim/index.js`),
        "build tap first: pnpm build",
      ).toBe(true);

      const script = `
      import React from "react";
      import { createTapRoot, useContextProvider } from "@assistant-ui/tap";
      import { createContext, useContext } from "@assistant-ui/tap/react-shim";
      const context = createContext("default");
      const root = createTapRoot(function Root() {
        return {
          fallback: useContext(context),
          provided: useContextProvider(context, "provided", () => useContext(context)),
        };
      });
      console.log(JSON.stringify({
        reactCreateContext: typeof React.createContext,
        ...root.getValue(),
      }));
    `;
      const output = execFileSync(
        process.execPath,
        ["--conditions", "react-server", "--input-type=module", "-e", script],
        { cwd: packageRoot, encoding: "utf8" },
      );

      expect(JSON.parse(output)).toEqual({
        reactCreateContext: "undefined",
        fallback: "default",
        provided: "provided",
      });
    });
  },
);

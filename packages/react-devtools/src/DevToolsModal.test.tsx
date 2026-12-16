/// <reference types="node" />
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import type { DevToolsModal } from "./DevToolsModal";

it("renders nothing and never loads the panel in a production bundle without process", async () => {
  const buildRequire = createRequire(
    resolve(__dirname, "../../x-buildutils/package.json"),
  );
  const { build } = buildRequire("rolldown");
  const { output } = await build({
    input: resolve(__dirname, "DevToolsModal.tsx"),
    external: ["react", "react/jsx-runtime", "./DevToolsModalImpl"],
    transform: { define: { "process.env.NODE_ENV": '"production"' } },
    output: { format: "cjs", dynamicImportInCjs: false },
    logLevel: "silent",
    write: false,
  });

  const require = createRequire(import.meta.url);
  const loadPanel = vi.fn();
  const exports = {} as { DevToolsModal: typeof DevToolsModal };
  runInNewContext(output[0].code, {
    exports,
    require: (id: string) =>
      id === "./DevToolsModalImpl" ? loadPanel() : require(id),
  });

  const html = renderToString(<exports.DevToolsModal />);
  await Promise.resolve();
  expect(loadPanel).not.toHaveBeenCalled();
  expect(html).toBe("");
});

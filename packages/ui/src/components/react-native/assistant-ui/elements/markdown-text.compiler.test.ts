/// <reference types="node" />
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { compileFunction } from "node:vm";
import { act, render } from "@testing-library/react";
import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { expect, it, vi } from "vitest";
import { reactCompiler } from "../../../../../../x-buildutils/src/react-compiler";

it("reuses a compiled block's renderer until its raw markdown changes", async () => {
  const buildRequire = createRequire(
    resolve(__dirname, "../../../../../../x-buildutils/package.json"),
  );
  const { build } = buildRequire("rolldown");
  const { output } = await build({
    input: resolve(__dirname, "markdown-text.tsx"),
    plugins: [reactCompiler()],
    external: (_id: string, importer?: string) => !!importer,
    output: { format: "cjs" },
    write: false,
  });

  const require = createRequire(import.meta.url);
  const markedRequire = createRequire(
    require.resolve("react-native-marked/package.json"),
  );
  const { lexer, Tokenizer } = markedRequire("marked");
  const Renderer = vi.fn(class {});
  const useMarkdown = vi.fn((raw: string) => raw);
  const modules: Record<string, unknown> = {
    react: React,
    "react/jsx-runtime": jsxRuntime,
    "react/compiler-runtime": require("@assistant-ui/tap/react-shim/compiler-runtime"),
    "react-native": { View: "div", Platform: { select: () => "monospace" } },
    "react-native-marked": {
      Renderer,
      MarkedTokenizer: Tokenizer,
      MarkedLexer: lexer,
      useMarkdown,
    },
    "@/components/assistant-ui/elements/surfaces": { useHydrated: () => false },
    uniwind: { useUniwind: () => ({}), useCSSVariable: () => [] },
  };
  const exports = {} as typeof import("./markdown-text");
  compileFunction(output[0].code, ["exports", "require"])(
    exports,
    (id: string) => modules[id] ?? {},
  );

  const markdown = (text: string, variant?: "muted") =>
    React.createElement(exports.MarkdownText, {
      type: "text",
      text,
      status: { type: "complete" },
      ...(variant && { variant }),
    });

  vi.useFakeTimers();
  try {
    const { container, rerender } = render(markdown("hello"));
    expect(container.textContent).toBe("hello");
    expect(Renderer).toHaveBeenCalledOnce();

    useMarkdown.mockClear();
    rerender(markdown("hello", "muted"));
    expect(useMarkdown).toHaveBeenCalled();
    expect(Renderer).toHaveBeenCalledOnce();

    rerender(markdown("hello world", "muted"));
    await act(() => vi.runOnlyPendingTimersAsync());
    expect(container.textContent).toBe("hello world");
    expect(Renderer).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});

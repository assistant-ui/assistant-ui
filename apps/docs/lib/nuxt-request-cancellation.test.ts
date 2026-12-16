import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { runInNewContext } from "node:vm";
import { ts } from "ts-morph";
import { expect, it, vi } from "vitest";

const ROOT = path.resolve(__dirname, "../../..");
const routeFiles = [
  "templates/nuxt/server/api/chat.post.ts",
  "examples/with-nuxt/server/api/chat.post.ts",
  "apps/docs/content/docs/vue/quickstart.mdx",
  "apps/docs/content/docs/vue/ssr.mdx",
  "apps/docs/content/docs/vue/(runtimes)/ai-sdk.mdx",
  "apps/docs/content/docs/vue/(guides)/model-context.mdx",
  "apps/docs/content/docs/vue/(guides)/reasoning.mdx",
  "apps/docs/content/docs/vue/(guides)/tools.mdx",
];

const require = createRequire(import.meta.url);

it.each(routeFiles)("cancels only disconnected streams in %s", async (file) => {
  const source = readFileSync(path.join(ROOT, file), "utf8");
  const route = file.endsWith(".mdx")
    ? source.split('```ts title="server/api/chat.post.ts"')[1]?.split("```")[0]
    : source;
  if (!route) throw new Error(`Missing chat route in ${file}`);
  const { outputText } = ts.transpileModule(route, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ESNext,
    },
  });

  for (const close of ["reading", "streaming", "finished"]) {
    const res = Object.assign(new EventEmitter(), {
      headersSent: false,
      writableFinished: false,
    });
    const streamText = vi.fn((_options: { abortSignal: AbortSignal }) => ({
      toUIMessageStreamResponse: () => new Response(),
    }));
    const exports = {} as {
      default: (event: { node: { res: typeof res } }) => Promise<Response>;
    };
    runInNewContext(outputText, {
      exports,
      require: (id: string) =>
        id === "ai" ? { ...require(id), streamText } : require(id),
      AbortController,
      Response,
      defineEventHandler: (handler: unknown) => handler,
      isAllowedRequestContext: () => true,
      readBody: async () => {
        if (close === "reading") res.emit("close");
        return { messages: [] };
      },
    });

    await exports.default({ node: { res } });
    expect(streamText, close).toHaveBeenCalledOnce();
    const signal = streamText.mock.calls[0]![0].abortSignal;
    expect(signal.aborted, close).toBe(close === "reading");
    if (close !== "reading") {
      res.headersSent = true;
      res.writableFinished = close === "finished";
      res.emit("close");
      expect(signal.aborted, close).toBe(close === "streaming");
    }
  }
});

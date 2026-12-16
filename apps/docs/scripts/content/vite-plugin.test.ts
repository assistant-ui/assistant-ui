import { afterEach, expect, it, vi } from "vitest";
import type { ResolvedConfig } from "vite";
import { docsContent } from "./vite-plugin.mts";
import { generateContentManifest, watchContentManifest } from "./manifest.mts";

const { close } = vi.hoisted(() => ({ close: vi.fn() }));
vi.mock("./manifest.mts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./manifest.mts")>()),
  generateContentManifest: vi.fn(),
  watchContentManifest: vi.fn(() => ({ close })),
}));

afterEach(() => vi.unstubAllEnvs());

it.each(["serve", "build"] as const)(
  "keeps the full content graph during production %s configuration",
  async (command) => {
    vi.stubEnv("DOCS_FULL", "");
    const plugin = docsContent();
    const configure = plugin.configResolved;
    if (typeof configure !== "function")
      throw new Error("Missing configuration hook.");
    await configure.call(
      {} as never,
      {
        root: "/docs",
        command,
        isProduction: true,
      } as ResolvedConfig,
    );
    expect(generateContentManifest).toHaveBeenCalledWith("/docs", {
      appRoot: "/docs",
      onDemand: false,
    });
    expect(watchContentManifest).not.toHaveBeenCalled();
  },
);

it("loads development pages on demand and closes its content watcher", async () => {
  vi.stubEnv("DOCS_FULL", "");
  const plugin = docsContent();
  if (
    typeof plugin.configResolved !== "function" ||
    typeof plugin.closeBundle !== "function"
  )
    throw new Error("Missing content lifecycle hooks.");
  await plugin.configResolved.call(
    {} as never,
    {
      root: "/docs",
      command: "serve",
      isProduction: false,
    } as ResolvedConfig,
  );
  expect(generateContentManifest).toHaveBeenCalledWith("/docs", {
    appRoot: "/docs",
    onDemand: true,
  });
  expect(watchContentManifest).toHaveBeenCalledOnce();
  await plugin.closeBundle.call({} as never);
  expect(close).toHaveBeenCalledOnce();
});

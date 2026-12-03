import { vi } from "vitest";

// Vitest runs "use cache" functions as plain calls, and cacheLife() throws outside a cacheComponents build.
vi.mock("next/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/cache")>()),
  cacheLife: () => {},
}));

// jsdom's Blob lacks stream(), which Shiki's inlined Oniguruma loader uses to gunzip its WASM.
if (typeof Blob.prototype.stream !== "function") {
  Blob.prototype.stream = function stream(this: Blob) {
    const bytes = this.arrayBuffer();
    return new ReadableStream<Uint8Array<ArrayBuffer>>({
      async start(controller) {
        controller.enqueue(new Uint8Array(await bytes));
        controller.close();
      },
    });
  };
}

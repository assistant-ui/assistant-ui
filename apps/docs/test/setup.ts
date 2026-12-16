import { vi } from "vitest";

vi.mock("@farm.js/core/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@farm.js/core/cache")>()),
  unstable_cache: <T>(fn: T) => fn,
}));

// jsdom's Blob lacks stream(), which Shiki's inlined Oniguruma loader uses to gunzip its WASM.
if (typeof Blob.prototype.stream !== "function") {
  Blob.prototype.stream = function stream(this: Blob) {
    const bytes = this.arrayBuffer();
    return new ReadableStream({
      type: "bytes",
      async start(controller) {
        controller.enqueue(new Uint8Array(await bytes));
        controller.close();
      },
    });
  };
}

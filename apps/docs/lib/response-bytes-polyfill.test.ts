import { afterEach, expect, it, vi } from "vitest";

const native = Object.getOwnPropertyDescriptor(Response.prototype, "bytes");

afterEach(() => {
  if (native) Object.defineProperty(Response.prototype, "bytes", native);
  vi.resetModules();
});

it("adds Response#bytes where the browser lacks it", async () => {
  Reflect.deleteProperty(Response.prototype, "bytes");
  expect(typeof Response.prototype.bytes).toBe("undefined");

  await import("./response-bytes-polyfill");

  const bytes = await new Response("hi").bytes();
  expect(bytes).toBeInstanceOf(Uint8Array);
  expect([...bytes]).toEqual([104, 105]);
});

it("keeps the native Response#bytes", async () => {
  await import("./response-bytes-polyfill");

  expect(Object.getOwnPropertyDescriptor(Response.prototype, "bytes")).toEqual(
    native,
  );
});

import { runInNewContext } from "node:vm";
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

class LegacyResponse {
  text: string;
  constructor(text: string) {
    this.text = text;
  }
  async arrayBuffer() {
    return new TextEncoder().encode(this.text).buffer;
  }
}

it("ships a classic script that adds the same Response#bytes", async () => {
  const { responseBytesPolyfillScript } =
    await import("./response-bytes-polyfill");
  class OldResponse extends LegacyResponse {}

  runInNewContext(responseBytesPolyfillScript, {
    Response: OldResponse,
    Uint8Array,
  });

  const bytes = await (
    new OldResponse("hi") as unknown as { bytes(): Promise<Uint8Array> }
  ).bytes();
  expect(bytes).toBeInstanceOf(Uint8Array);
  expect([...bytes]).toEqual([104, 105]);
});

it("leaves a native Response#bytes in place from the classic script", async () => {
  const { responseBytesPolyfillScript } =
    await import("./response-bytes-polyfill");
  class ModernResponse extends LegacyResponse {
    bytes() {
      return Promise.resolve(new Uint8Array([1]));
    }
  }
  const native = ModernResponse.prototype.bytes;

  runInNewContext(responseBytesPolyfillScript, {
    Response: ModernResponse,
    Uint8Array,
  });

  expect(ModernResponse.prototype.bytes).toBe(native);
});

it("rejects, as the native method does, when this is not a Response", async () => {
  Reflect.deleteProperty(Response.prototype, "bytes");
  await import("./response-bytes-polyfill");

  const result = Response.prototype.bytes.call({} as Response);
  expect(result).toBeInstanceOf(Promise);
  await expect(result).rejects.toThrow(TypeError);
});

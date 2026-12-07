// Shiki's inlined Oniguruma WASM calls Response#bytes() when its module loads,
// and Safari before 18 and Chrome before 132 lack it.
if (
  typeof Response !== "undefined" &&
  typeof Response.prototype.bytes !== "function"
) {
  Object.defineProperty(Response.prototype, "bytes", {
    configurable: true,
    writable: true,
    value: async function bytes(this: Response) {
      return new Uint8Array(await this.arrayBuffer());
    },
  });
}

export {};

// Shiki's inlined Oniguruma WASM calls Response#bytes() when its module loads,
// and Safari before 18 and Chrome before 132 lack it. One function installs
// it: this module runs it, and the root layout inlines its source as a classic
// script in <head>, which runs before any module script. Farm has no client
// entry that runs first, so a client chunk that loads Shiki could otherwise
// evaluate before this module. It reads only globals, so its source runs on
// its own.
function installResponseBytes() {
  if (
    typeof Response === "undefined" ||
    typeof Response.prototype.bytes === "function"
  )
    return;
  Object.defineProperty(Response.prototype, "bytes", {
    configurable: true,
    writable: true,
    value: function bytes(this: Response) {
      return this.arrayBuffer().then((buffer) => new Uint8Array(buffer));
    },
  });
}

installResponseBytes();

export const responseBytesPolyfillScript = `(${installResponseBytes.toString()})();`;

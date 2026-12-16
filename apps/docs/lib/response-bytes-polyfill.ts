// Shiki's inlined Oniguruma WASM calls Response#bytes() when its module loads,
// and Safari before 18 and Chrome before 132 lack it. The module installs it
// directly, and the root layout inlines the static classic script in <head> so
// it runs ahead of every module script.
if (
  typeof Response !== "undefined" &&
  typeof Response.prototype.bytes !== "function"
) {
  Object.defineProperty(Response.prototype, "bytes", {
    configurable: true,
    writable: true,
    // async, as the native method is: a failure is a rejected promise, never
    // a synchronous throw.
    value: async function bytes(this: Response) {
      return new Uint8Array(await this.arrayBuffer());
    },
  });
}

export const responseBytesPolyfillScript =
  '(function(){if(typeof Response==="undefined"||typeof Response.prototype.bytes==="function")return;Object.defineProperty(Response.prototype,"bytes",{configurable:true,writable:true,value:async function bytes(){return new Uint8Array(await this.arrayBuffer());}});})();';

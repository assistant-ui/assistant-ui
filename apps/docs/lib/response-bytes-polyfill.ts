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

/**
 * The same polyfill as a classic script. The root layout inlines it in <head>,
 * where it runs before any module script: Farm has no client entry that runs
 * first, and a client chunk that loads Shiki can evaluate before this module.
 */
export const responseBytesPolyfillScript = `if(typeof Response!=="undefined"&&typeof Response.prototype.bytes!=="function"){Object.defineProperty(Response.prototype,"bytes",{configurable:true,writable:true,value:function bytes(){return this.arrayBuffer().then(function(buffer){return new Uint8Array(buffer)})}})}`;

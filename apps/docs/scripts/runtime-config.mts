import path from "node:path";
import type { Plugin } from "vite";

// Farm bundles farm.config into the server; only request hooks belong there.
export function runtimeConfig(root: string): Plugin {
  const config = path.resolve(root, "farm.config.ts");
  return {
    name: "docs:runtime-config",
    apply: "build",
    enforce: "pre",
    transform(_code, id) {
      if (
        this.environment.name !== "ssr" ||
        path.resolve(id.split("?", 1)[0]!) !== config
      )
        return;
      return {
        code: `export { default } from ${JSON.stringify(path.join(root, "farm.runtime.ts").split(path.sep).join("/"))};`,
        map: null,
      };
    },
  };
}

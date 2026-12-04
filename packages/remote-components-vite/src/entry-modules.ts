const RUNTIME_SHIM = "\0rc-runtime-shim";

/** `@assistant-ui/remote-components-runtime` as seen by bundled code: the tag's `window.rc`. */
export const RUNTIME_SHIM_CODE = [
  `const rc = window.rc;`,
  `if (rc === undefined) throw new Error("[rc] rc-runtime.js must load before the app (add the runtime tag first in <head>)");`,
  `export { rc };`,
].join("\n");

/**
 * A module the entry imports before the component, so it listens for the
 * first `props-changed` before the component module runs (a component
 * with top-level await would otherwise run the entry's body after the
 * event).
 */
export const FIRST_PROPS_ID = "\0rc-first-props";
export const FIRST_PROPS_CODE = [
  `import { rc } from "@assistant-ui/remote-components-runtime";`,
  `export const firstProps = window.parent === window ? Promise.resolve() : new Promise((r) => rc.addEventListener("props-changed", () => r(), { once: true }));`,
].join("\n");

export function entryHooks(
  isEntry: (id: string) => boolean,
  loadEntry: (id: string) => string,
) {
  return {
    resolveId(id: string) {
      if (isEntry(id)) return "\0" + id;
      if (id === "@assistant-ui/remote-components-runtime") return RUNTIME_SHIM;
      if (id === FIRST_PROPS_ID) return FIRST_PROPS_ID;
      return null;
    },
    load(id: string) {
      if (id === RUNTIME_SHIM) return RUNTIME_SHIM_CODE;
      if (id === FIRST_PROPS_ID) return FIRST_PROPS_CODE;
      if (id.startsWith("\0") && isEntry(id.slice(1))) return loadEntry(id);
      return null;
    },
  };
}

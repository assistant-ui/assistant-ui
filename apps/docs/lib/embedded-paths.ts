import { RENDERER_PATH } from "./renderer";

export const VARIANTS_DEMO_PATH = "/variants-demo";

/** Pages that only render inside an iframe, so they skip the site's own chrome. */
export const BLOCK_PREVIEW_PATHS: readonly string[] = [
  "/blocks/demos/document-editor",
  "/blocks/demos/chat-basic",
  "/blocks/demos/images",
  "/blocks/demos/memory",
  "/blocks/demos/chat",
  "/blocks/demos/full-chat",
];

/** Every page under it is a registry example the Library frames. */
export const REGISTRY_PREVIEW_PATH = "/view/";

/** An entry that ends in a slash covers every page under it. */
export const EMBEDDED_PATHS: readonly string[] = [
  RENDERER_PATH,
  VARIANTS_DEMO_PATH,
  ...BLOCK_PREVIEW_PATHS,
  REGISTRY_PREVIEW_PATH,
];

export function isEmbeddedPath(pathname: string): boolean {
  return EMBEDDED_PATHS.some((path) =>
    path.endsWith("/") ? pathname.startsWith(path) : pathname === path,
  );
}

export function isAssistantHiddenPath(pathname: string): boolean {
  return isEmbeddedPath(pathname);
}

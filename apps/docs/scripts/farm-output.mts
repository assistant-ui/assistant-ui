import path from "node:path";

export const DOCS_ROOT = process.cwd();
export const FARM_ROOT = path.join(DOCS_ROOT, ".farm");
export const SERVER_ROOT = process.env.VERCEL
  ? path.join(DOCS_ROOT, ".vercel/output/functions/__nitro.func")
  : path.join(FARM_ROOT, ".output/server");
export const PUBLIC_ROOT = process.env.VERCEL
  ? path.join(DOCS_ROOT, ".vercel/output/static")
  : path.join(FARM_ROOT, ".output/public");
export const DIAGNOSTICS_ROOT = path.join(FARM_ROOT, "diagnostics");

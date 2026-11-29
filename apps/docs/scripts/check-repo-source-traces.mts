import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { DOCS_ROOT, FARM_ROOT, SERVER_ROOT } from "./farm-output.mts";

const requiredRoutes = [
  "/api/doc/chat",
  "/api/xulux/chat",
  "/api/xulux/demo-download",
  "/api/xulux/learn/chat",
  "/api/xulux/learn/download",
  "/api/xulux/learn/source",
  "/api/mcp",
  "/api/llms.mdx/[[...slug]]",
];
const manifest = JSON.parse(
  await readFile(path.join(FARM_ROOT, "route-runtime-manifest.json"), "utf8"),
) as { routes: { kind: string; pattern: string }[] };
const routes = new Set(
  manifest.routes
    .filter(({ kind }) => kind === "api")
    .map(({ pattern }) => pattern),
);
for (const route of requiredRoutes) {
  if (!routes.has(route))
    throw new Error(
      `Required source-reading route ${route} is missing from the Farm build.`,
    );
}
const source = path.join(DOCS_ROOT, "generated/.repo-source");
const shipped = path.join(SERVER_ROOT, "generated/.repo-source");
let count = 0;
async function check(directory: string) {
  for (const entry of await readdir(path.join(source, directory), {
    withFileTypes: true,
  })) {
    const relative = path.join(directory, entry.name);
    if (entry.isDirectory()) await check(relative);
    else {
      const [expected, actual] = await Promise.all([
        readFile(path.join(source, relative)),
        readFile(path.join(shipped, relative)),
      ]);
      if (!expected.equals(actual))
        throw new Error(
          `The built server ships stale repo source: ${relative}.`,
        );
      count++;
    }
  }
}
await check("");
if (count === 0) throw new Error("The built server has no repo-source files.");
console.log(
  `Verified ${count} repo-source files in Farm's shared server artifact and all ${requiredRoutes.length} required routes. Runtime highlighting is checked by collect:production.`,
);

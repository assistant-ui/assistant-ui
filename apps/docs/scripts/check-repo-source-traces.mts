import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { DOCS_ROOT, FARM_ROOT, SERVER_ROOT } from "./farm-output.mts";
import { RUNTIME_FILES } from "./repo-source-output.mts";

const requiredRoutes = [
  "/api/doc/chat",
  "/api/diagrammatic/examples/[...file]",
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

for (const file of RUNTIME_FILES) {
  if (!existsSync(path.join(SERVER_ROOT, file)))
    throw new Error(`The built server is missing runtime file: ${file}.`);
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

let checkedFunctions = 1;
if (process.env.VERCEL) {
  const functionsRoot = path.join(DOCS_ROOT, ".vercel/output/functions");
  const configPath = path.join(DOCS_ROOT, ".vercel/output/config.json");
  if (!existsSync(configPath))
    throw new Error(
      "Vercel build output is missing .vercel/output/config.json.",
    );
  const funcDirs: string[] = [];
  const walkFuncs = async (dir: string) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const full = path.join(dir, entry.name);
      if (entry.name.endsWith(".func")) funcDirs.push(full);
      else await walkFuncs(full);
    }
  };
  await walkFuncs(functionsRoot);
  checkedFunctions = funcDirs.length;
  for (const funcDir of funcDirs) {
    if (path.resolve(funcDir) === path.resolve(SERVER_ROOT)) continue;
    const vcConfig = JSON.parse(
      await readFile(path.join(funcDir, ".vc-config.json"), "utf8"),
    ) as { runtime?: string };
    if (vcConfig.runtime === "edge") continue;
    for (const file of RUNTIME_FILES) {
      if (!existsSync(path.join(funcDir, file)))
        throw new Error(
          `Split Vercel function ${path.relative(functionsRoot, funcDir)} is missing runtime file: ${file}.`,
        );
    }
  }
}

console.log(
  `Verified ${count} repo-source files, ${RUNTIME_FILES.length} runtime file entries across ${checkedFunctions} server function(s), and all ${requiredRoutes.length} required routes. Runtime highlighting is checked by collect:production.`,
);

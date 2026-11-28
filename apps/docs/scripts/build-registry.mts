import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  assertRegistry,
  REGISTRY_URL,
  registryComponentsSource,
  registryIndexSource,
  registryItemFiles,
  registryJson,
} from "./registry-outputs.mts";

const APP_DIR = process.cwd();
const REGISTRY_DIR = path.join(APP_DIR, "registry");
const OUTPUT_DIR = path.join(APP_DIR, "public", "r");

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

// Item files name their dependencies by address, so a registry served from
// another origin (a local server, a preview) is built with its own.
const registryUrl = (process.env["REGISTRY_URL"] ?? REGISTRY_URL).replace(
  /\/+$/,
  "",
);

assertRegistry();
const registry = json(registryJson(registryUrl));
const itemFiles = await registryItemFiles(APP_DIR, registryUrl);

await fs.rm(OUTPUT_DIR, { recursive: true, force: true });
await fs.mkdir(OUTPUT_DIR, { recursive: true });

const outputs = new Map([
  [path.join(APP_DIR, "registry.json"), registry],
  [path.join(OUTPUT_DIR, "registry.json"), registry],
  [path.join(REGISTRY_DIR, "__index__.tsx"), registryIndexSource()],
  [path.join(REGISTRY_DIR, "__components__.tsx"), registryComponentsSource()],
  ...[...itemFiles].map(
    ([name, item]) =>
      [path.join(OUTPUT_DIR, `${name}.json`), json(item)] as const,
  ),
]);
await Promise.all(
  [...outputs].map(([filePath, source]) => fs.writeFile(filePath, source)),
);
execFileSync(
  path.join(APP_DIR, "..", "..", "node_modules", ".bin", "oxfmt"),
  [...outputs.keys()],
  { stdio: "inherit" },
);

console.log(
  `Wrote registry.json and ${itemFiles.size} item files for ${registryUrl}.`,
);

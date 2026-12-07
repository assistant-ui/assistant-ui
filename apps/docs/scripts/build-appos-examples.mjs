import { execFileSync } from "node:child_process";
import { hash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { getAppOSExamples } from "../lib/examples.ts";

const docs = fileURLToPath(new URL("..", import.meta.url));
const repo = join(docs, "../..");
const publicDir = join(docs, "public/appos");

/** Every example whose page runs it as an appOS app: its folder under examples/. */
const names = getAppOSExamples();

// Turbo builds these prerequisites for docs build and dev. Direct pnpm runs need them too.
if (!process.env.TURBO_HASH) {
  execFileSync(
    process.execPath,
    [
      fileURLToPath(import.meta.resolve("turbo")),
      "run",
      "build:appos",
      ...names.map((name) => `--filter=${name}`),
    ],
    { cwd: repo, stdio: "inherit" },
  );
}

await mkdir(publicDir, { recursive: true });
const existing = await readdir(publicDir);
const manifest = {};
const kept = new Set();

for (const name of names) {
  const bundle = await readFile(
    join(repo, "examples", name, ".next-appos/example.wbn"),
  );
  const filename = `${name}.${hash("sha256", bundle).slice(0, 12)}.wbn`;
  await writeFile(join(publicDir, filename), bundle);
  manifest[name] = `/appos/${filename}`;
  kept.add(filename);
}
for (const file of existing) {
  if (file.endsWith(".wbn") && !kept.has(file)) await rm(join(publicDir, file));
}

await mkdir(join(docs, "generated"), { recursive: true });
await writeFile(
  join(docs, "generated/appos-examples.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
);

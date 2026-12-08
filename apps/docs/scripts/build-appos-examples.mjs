// Builds each example the docs run as an appOS app (`appos` in lib/examples.ts)
// and copies its bundle to public/appos/, with a content hash in its name.
//
// The examples carry nothing for this, since they are also create-CLI
// templates. `next build` runs in each one with appOS's Next.js adapter set
// through NEXT_ADAPTER_PATH (Next's default `adapterPath`), which writes the
// app to `.next/appos/`, and the bundle is packed here. The examples are
// workspace devDependencies of the docs, so Turbo runs their own build first
// (never alongside this one, in the same `.next`) and Vercel installs them
// with the docs.
//
// --if-missing (docs dev): keep an example's bundle that is already in
// public/appos/ while nothing it is built from is newer: no file in the
// example, and no built file (dist/) of a workspace package it imports.
import { execFile } from "node:child_process";
import { hash } from "node:crypto";
import {
  mkdir,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { pack } from "@assistant-ui/appos/pack";
import { getAppOSExamples } from "../lib/examples.ts";

const docs = fileURLToPath(new URL("..", import.meta.url));
const repo = join(docs, "../..");
const publicDir = join(docs, "public/appos");
const adapter = createRequire(import.meta.url).resolve(
  "@assistant-ui/appos/next",
);
const ifMissing = process.argv.includes("--if-missing");

/** Every example whose page runs it as an appOS app: its folder under examples/. */
const names = getAppOSExamples();

await mkdir(publicDir, { recursive: true });
const existing = await readdir(publicDir);
const skipped = new Set(["node_modules", ".next"]);

/**
 * The newest modification time of the example's own files and folders. A
 * folder's changes when a file in it is added, removed or renamed.
 */
async function newestSource(dir) {
  let newest = (await stat(dir)).mtimeMs;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (skipped.has(entry.name)) continue;
    const path = join(dir, entry.name);
    newest = Math.max(
      newest,
      entry.isDirectory()
        ? await newestSource(path)
        : (await stat(path)).mtimeMs,
    );
  }
  return newest;
}

/**
 * The newest of the package's own files (for an example) or its dist/ (for a
 * workspace package), and of the workspace packages it imports, transitively.
 */
async function newestInput(dir, own, seen = new Set()) {
  seen.add(dir);
  let newest = own
    ? await newestSource(dir)
    : await newestSource(join(dir, "dist")).catch(() => 0);
  const pkg = JSON.parse(await readFile(join(dir, "package.json"), "utf8"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const [dep, range] of Object.entries(deps)) {
    if (!String(range).startsWith("workspace:")) continue;
    const depDir = await realpath(join(dir, "node_modules", dep)).catch(
      () => undefined,
    );
    if (!depDir || seen.has(depDir)) continue;
    newest = Math.max(newest, await newestInput(depDir, false, seen));
  }
  return newest;
}

/** The example's bundle in public/appos/, if it is newer than its inputs. */
async function builtBefore(name) {
  const file = existing.find(
    (file) => file.startsWith(`${name}.`) && file.endsWith(".wbn"),
  );
  if (!file) return undefined;
  const { mtimeMs } = await stat(join(publicDir, file));
  return mtimeMs >= (await newestInput(join(repo, "examples", name), true))
    ? file
    : undefined;
}

/** Builds one example with the adapter and returns its bundle's public filename. */
async function build(name) {
  const dir = join(repo, "examples", name);
  await promisify(execFile)("pnpm", ["exec", "next", "build"], {
    cwd: dir,
    env: {
      ...process.env,
      NEXT_ADAPTER_PATH: adapter,
      NEXT_TELEMETRY_DISABLED: "1",
    },
    maxBuffer: 64 * 1024 * 1024,
  }).catch((error) => {
    throw new Error(
      `next build with the appOS adapter failed in examples/${name}: ${error.message}\n${error.stdout ?? ""}${error.stderr ?? ""}`,
      { cause: error },
    );
  });
  const out = join(tmpdir(), `appos-example-${name}-${process.pid}.wbn`);
  await pack({ dir: join(dir, ".next/appos"), out });
  const bundle = await readFile(out);
  await rm(out, { force: true });
  const filename = `${name}.${hash("sha256", bundle).slice(0, 12)}.wbn`;
  await writeFile(join(publicDir, filename), bundle);
  console.log(`appOS example ${name}: public/appos/${filename}`);
  return filename;
}

// Next builds are heavy: a few at a time.
const manifest = {};
const queue = [...names];
const workers = Array.from(
  { length: Math.max(1, Math.floor(availableParallelism() / 4)) },
  async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const reuse = ifMissing ? await builtBefore(name) : undefined;
      manifest[name] = `/appos/${reuse ?? (await build(name))}`;
    }
  },
);
await Promise.all(workers);

const kept = new Set(Object.values(manifest).map((src) => src.slice(7)));
for (const file of existing) {
  if (file.endsWith(".wbn") && !kept.has(file)) await rm(join(publicDir, file));
}

await mkdir(join(docs, "generated"), { recursive: true });
await writeFile(
  join(docs, "generated/appos-examples.json"),
  `${JSON.stringify(Object.fromEntries(names.map((n) => [n, manifest[n]])), null, 2)}\n`,
);

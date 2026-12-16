// Builds each example the docs run as an appOS app (`appos` in lib/examples.ts)
// and copies its bundle to public/appos/, with a content hash in its name.
//
// The examples carry nothing for this, since they are also create-CLI
// templates. `next build` runs in each one with appOS's Next.js adapter set
// through NEXT_ADAPTER_PATH (Next's default `adapterPath`), which builds in
// the example's `.next/cache/appos/`, apart from its own build, and packs the
// bundle to APPOS_OUT. The examples are workspace devDependencies of the
// docs, so Turbo builds what they import first and Vercel installs them with
// the docs.
//
// generated/appos-examples.json maps each example to its bundle and what it
// was built from (buildHashes in appos-example-hashes.mts): the Turbo hash of
// the example's build, the version of @assistant-ui/appos that packed it and
// the text of this script and of appos-example-hashes.mts. --if-missing (docs
// dev): keep an example's bundle that is still in public/appos/ while all
// three are the same.
import { execFile } from "node:child_process";
import { hash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { availableParallelism, tmpdir, totalmem } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { getAppOSExamples } from "../lib/examples.ts";
import { buildHashes, builtFrom } from "./appos-example-hashes.mts";

const docs = fileURLToPath(new URL("..", import.meta.url));
const repo = join(docs, "../..");
const publicDir = join(docs, "public/appos");
const adapter = createRequire(import.meta.url).resolve(
  "@assistant-ui/appos/next",
);
const ifMissing = process.argv.includes("--if-missing");

/** Every example whose page runs it as an appOS app: its folder under examples/. */
const names = getAppOSExamples();

const manifestFile = join(docs, "generated/appos-examples.json");

await mkdir(publicDir, { recursive: true });
const existing = await readdir(publicDir);
const hashes = await buildHashes(repo, names, fileURLToPath(import.meta.url), {
  ifMissing,
  env: process.env,
});
const previous = ifMissing
  ? await readFile(manifestFile, "utf8")
      .then(JSON.parse)
      .catch(() => ({}))
  : {};

/** Builds one example with the adapter and returns its bundle's public filename. */
async function build(name) {
  const dir = join(repo, "examples", name);
  const out = join(tmpdir(), `appos-example-${name}-${process.pid}.wbn`);
  const nextBin = createRequire(join(dir, "package.json")).resolve(
    "next/dist/bin/next",
  );
  await promisify(execFile)(process.execPath, [nextBin, "build"], {
    cwd: dir,
    env: {
      ...process.env,
      NEXT_ADAPTER_PATH: adapter,
      APPOS_OUT: out,
      NEXT_TELEMETRY_DISABLED: "1",
    },
    maxBuffer: 64 * 1024 * 1024,
  }).catch((error) => {
    throw new Error(
      `next build with the appOS adapter failed in examples/${name}: ${error.message}\n${error.stdout ?? ""}${error.stderr ?? ""}`,
      { cause: error },
    );
  });
  const bundle = await readFile(out);
  await rm(out, { force: true });
  const filename = `${name}.${hash("sha256", bundle).slice(0, 12)}.wbn`;
  await writeFile(join(publicDir, filename), bundle);
  console.log(`appOS example ${name}: public/appos/${filename}`);
  return filename;
}

// Run Next builds directly via node (avoiding concurrent pnpm invocations) with
// CPU and memory-aware concurrency (~4 GB per concurrent Next build).
const manifest = {};
const queue = [...names];
const cpuCap = Math.floor(availableParallelism() / 2);
const memCap = Math.floor(totalmem() / (4 * 1024 ** 3));
const workers = Array.from(
  { length: Math.min(names.length, Math.max(1, Math.min(cpuCap, memCap))) },
  async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const file =
        builtFrom(previous[name], hashes[name], existing) ??
        (await build(name));
      manifest[name] = { src: `/appos/${file}`, hash: hashes[name] };
    }
  },
);
await Promise.all(workers);

const kept = new Set(Object.values(manifest).map(({ src }) => src.slice(7)));
for (const file of existing) {
  if (file.endsWith(".wbn") && !kept.has(file)) await rm(join(publicDir, file));
}

await mkdir(join(docs, "generated"), { recursive: true });
await writeFile(
  manifestFile,
  `${JSON.stringify(Object.fromEntries(names.map((n) => [n, manifest[n]])), null, 2)}\n`,
);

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
// generated/appos-examples.json maps each example to its bundle and what it
// was built from: the Turbo hash of the example's build and the version of
// @assistant-ui/appos that packed it. --if-missing (docs dev): keep an
// example's bundle that is still in public/appos/ while both are the same.
import { execFile } from "node:child_process";
import { hash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire, findPackageJSON } from "node:module";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { pack } from "@assistant-ui/appos/pack";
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
const { version } = JSON.parse(
  await readFile(
    findPackageJSON("@assistant-ui/appos", import.meta.url),
    "utf8",
  ),
);
const turboHashes = await buildHashes(repo, names);
const hashes = Object.fromEntries(
  names.map((name) => [name, `${turboHashes[name]} appos@${version}`]),
);
const previous = ifMissing
  ? await readFile(manifestFile, "utf8")
      .then(JSON.parse)
      .catch(() => ({}))
  : {};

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

import {
  appendFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, it } from "vitest";
import { getAppOSExamples } from "../lib/examples";
import { buildHashes, builtFrom } from "./appos-example-hashes.mts";

const repo = resolve(import.meta.dirname, "../../..");
const built = { src: "/appos/app.0123456789ab.wbn", hash: "aaaa" };
const files = ["app.0123456789ab.wbn"];

it("keeps a bundle built from the same hash", () => {
  expect(builtFrom(built, "aaaa", files)).toBe("app.0123456789ab.wbn");
});

it.each([
  ["the hash differs", built, "bbbb", files],
  ["the bundle is gone", built, "aaaa", []],
  ["it was never built", undefined, "aaaa", files],
  ["the manifest predates hashes", built.src, "aaaa", files],
])("rebuilds when %s", (_, previous, hash, existing) => {
  expect(builtFrom(previous, hash, existing)).toBeUndefined();
});

it("reads the build hash of each appOS example", async () => {
  const names = getAppOSExamples();
  const hashes = await buildHashes(
    repo,
    names,
    join(import.meta.dirname, "build-appos-examples.mjs"),
  );
  expect(Object.keys(hashes)).toEqual(names);
  for (const name of names)
    expect(hashes[name], name).toMatch(
      /^[0-9a-f]{16} appos@\S+ build-appos-examples\.mjs@[0-9a-f]{16}$/,
    );
}, 60_000);

/**
 * Runs `test` on a Turbo repo whose `app` builds from the dist/ of its
 * dependency `lib` (lib's build copies src/ to dist/), with a builder script
 * outside the repo.
 */
async function withRepo(
  test: (paths: {
    fixture: string;
    builder: string;
    lib: string;
  }) => Promise<void>,
) {
  const dir = await mkdtemp(join(tmpdir(), "appos-example-hashes-"));
  try {
    const fixture = join(dir, "repo");
    const lib = join(fixture, "packages/lib");
    const write = async (file: string, text: string) => {
      await mkdir(dirname(join(fixture, file)), { recursive: true });
      await writeFile(join(fixture, file), text);
    };
    await write(
      "package.json",
      JSON.stringify({
        name: "fixture",
        private: true,
        packageManager: "npm@10.0.0",
        workspaces: ["packages/*"],
      }),
    );
    await write(
      "turbo.json",
      JSON.stringify({
        tasks: { build: { dependsOn: ["^build"], outputs: ["dist/**"] } },
      }),
    );
    await write(
      "packages/lib/package.json",
      JSON.stringify({
        name: "lib",
        scripts: {
          build: `node -e "require('fs').cpSync('src', 'dist', { recursive: true })"`,
        },
      }),
    );
    await write("packages/lib/src/index.js", "export const v = 1;\n");
    await write(
      "packages/app/package.json",
      JSON.stringify({
        name: "app",
        scripts: { build: "exit 1" },
        devDependencies: { lib: "*" },
      }),
    );
    await mkdir(join(fixture, "node_modules/.bin"), { recursive: true });
    await symlink(
      join(repo, "node_modules/.bin/turbo"),
      join(fixture, "node_modules/.bin/turbo"),
    );
    const builder = join(dir, "build.mjs");
    await writeFile(builder, "// builds the bundles\n");
    await test({ fixture, builder, lib });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

it("builds a dependency's dist/ from its current sources first", async () => {
  await withRepo(async ({ fixture, builder, lib }) => {
    await buildHashes(fixture, ["app"], builder);
    expect(await readFile(join(lib, "dist/index.js"), "utf8")).toBe(
      "export const v = 1;\n",
    );
    // An edit with dist/ not rebuilt, as in `cd apps/docs && pnpm dev`.
    await writeFile(join(lib, "src/index.js"), "export const v = 2;\n");
    await buildHashes(fixture, ["app"], builder);
    expect(await readFile(join(lib, "dist/index.js"), "utf8")).toBe(
      "export const v = 2;\n",
    );
  });
}, 30_000);

it("changes when the builder script changes", async () => {
  await withRepo(async ({ fixture, builder }) => {
    const before = await buildHashes(fixture, ["app"], builder);
    expect(await buildHashes(fixture, ["app"], builder)).toEqual(before);
    await appendFile(builder, "// edited\n");
    expect((await buildHashes(fixture, ["app"], builder)).app).not.toBe(
      before.app,
    );
  });
}, 30_000);

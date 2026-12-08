import { execFile } from "node:child_process";
import { hash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { findPackageJSON } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

/** An example's bundle in public/appos/ and a hash of what it was built from. */
export type AppOSExampleBuild = { src: string; hash: string };

async function turbo(repo: string, args: string[]): Promise<string> {
  const { stdout } = await promisify(execFile)(
    join(repo, "node_modules/.bin/turbo"),
    args,
    { cwd: repo, maxBuffer: 64 * 1024 * 1024 },
  ).catch((error) => {
    throw new Error(
      `turbo ${args.join(" ")} failed: ${error.message}\n${error.stdout ?? ""}${error.stderr ?? ""}`,
      { cause: error },
    );
  });
  return stdout;
}

/**
 * Turbo's hash of each example's `build` task. It covers the example's files,
 * the workspace packages it depends on (and theirs, transitively), its
 * registry packages in the lockfile and the env its build reads.
 */
export async function turboHashes(
  repo: string,
  names: string[],
): Promise<Record<string, string>> {
  const { tasks } = JSON.parse(
    await turbo(repo, [
      "run",
      "build",
      ...names.map((name) => `--filter=${name}`),
      "--dry=json",
    ]),
  ) as { tasks: { taskId: string; hash: string }[] };
  return Object.fromEntries(
    names.map((name) => {
      const task = tasks.find(({ taskId }) => taskId === `${name}#build`);
      if (!task) throw new Error(`turbo has no build task for ${name}`);
      return [name, task.hash];
    }),
  );
}

/**
 * What each example's bundle is built from, one string per example:
 * - Its Turbo hash (turboHashes). The bundle is built from the dist/ of the
 *   workspace packages the example depends on, which the hash leaves out, so
 *   Turbo builds them first: it rebuilds or restores each dist/ that doesn't
 *   match its package's sources. A full build (no `ifMissing`) that Turbo
 *   runs skips this: `env.TURBO_HASH` is set, and docs#build runs after
 *   Turbo has built them.
 * - The version of @assistant-ui/appos, whose adapter and pack make the bundle.
 * - A hash of `builder`, the script that runs them, and of this file.
 */
export async function buildHashes(
  repo: string,
  names: string[],
  builder: string,
  {
    ifMissing,
    env,
  }: { ifMissing: boolean; env: Record<string, string | undefined> },
): Promise<Record<string, string>> {
  if (ifMissing || !env["TURBO_HASH"]) {
    await turbo(repo, [
      "run",
      "build",
      ...names.map((name) => `--filter=${name}^...`),
      "--output-logs=errors-only",
    ]);
  }
  const hashes = await turboHashes(repo, names);
  const { version } = JSON.parse(
    await readFile(
      findPackageJSON("@assistant-ui/appos", import.meta.url)!,
      "utf8",
    ),
  ) as { version: string };
  const scripts = hash(
    "sha256",
    Buffer.concat(
      await Promise.all(
        [builder, fileURLToPath(import.meta.url)].map((file) => readFile(file)),
      ),
    ),
  ).slice(0, 16);
  return Object.fromEntries(
    names.map((name) => [
      name,
      `${hashes[name]} appos@${version} scripts@${scripts}`,
    ]),
  );
}

/**
 * The public/appos/ file of a bundle built before from `hash`, if it is still
 * there. `previous` is the example's entry in the last manifest, whatever its
 * shape.
 */
export function builtFrom(
  previous: unknown,
  hash: string,
  files: string[],
): string | undefined {
  const { src, hash: builtHash } = (previous ??
    {}) as Partial<AppOSExampleBuild>;
  if (builtHash !== hash) return undefined;
  return files.find((file) => src === `/appos/${file}`);
}

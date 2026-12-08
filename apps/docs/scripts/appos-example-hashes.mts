import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";

/** An example's bundle in public/appos/ and a hash of what it was built from. */
export type AppOSExampleBuild = { src: string; hash: string };

/**
 * Turbo's hash of each example's `build` task. It covers the example's files,
 * the workspace packages it depends on (and theirs, transitively), its
 * registry packages in the lockfile and the env its build reads.
 */
export async function buildHashes(
  repo: string,
  names: string[],
): Promise<Record<string, string>> {
  const { stdout } = await promisify(execFile)(
    join(repo, "node_modules/.bin/turbo"),
    ["run", "build", ...names.map((name) => `--filter=${name}`), "--dry=json"],
    { cwd: repo, maxBuffer: 64 * 1024 * 1024 },
  );
  const { tasks } = JSON.parse(stdout) as {
    tasks: { taskId: string; hash: string }[];
  };
  return Object.fromEntries(
    names.map((name) => {
      const task = tasks.find(({ taskId }) => taskId === `${name}#build`);
      if (!task) throw new Error(`turbo has no build task for ${name}`);
      return [name, task.hash];
    }),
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

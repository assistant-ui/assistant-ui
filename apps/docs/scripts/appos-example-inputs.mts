import { execFile } from "node:child_process";
import { readdir, readFile, realpath, stat } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { promisify } from "node:util";

const newest = (times: number[]) => times.reduce((a, b) => Math.max(a, b), 0);

/**
 * The newest modification time of the files and folders inside `dir`. A
 * folder's changes when a file in it is added, removed or renamed.
 */
async function newestFile(dir: string): Promise<number> {
  const entries = await readdir(dir, { recursive: true });
  return newest(
    await Promise.all(
      entries.map(async (entry) => (await stat(join(dir, entry))).mtimeMs),
    ),
  );
}

/**
 * The newest modification time of the source files inside `dir`, the ones git
 * tracks or doesn't ignore, and of the folders holding them. `dir`'s own is
 * left out, since creating its node_modules/ or .next/ changes it, so a file
 * removed from the top of `dir` goes unseen.
 */
async function newestSource(dir: string): Promise<number> {
  const { stdout } = await promisify(execFile)(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: dir, maxBuffer: 64 * 1024 * 1024 },
  );
  const paths = new Set<string>();
  for (const file of stdout.split("\0").filter(Boolean)) {
    for (let path = file; path !== "."; path = dirname(path)) paths.add(path);
  }
  return newest(
    await Promise.all(
      [...paths].map((path) =>
        stat(join(dir, path)).then(
          ({ mtimeMs }) => mtimeMs,
          () => 0,
        ),
      ),
    ),
  );
}

const readJson = async (file: string) =>
  JSON.parse(await readFile(file, "utf8")) as Record<string, unknown>;

const exists = (path: string) =>
  stat(path).then(
    () => true,
    () => false,
  );

/** The folder holding the nearest package.json at or above `path`. */
async function packageOf(path: string): Promise<string> {
  for (let dir = path; ; dir = dirname(dir)) {
    if ((await exists(join(dir, "package.json"))) || dir === dirname(dir)) {
      return dir;
    }
  }
}

/**
 * The workspace packages the example imports source from through its
 * tsconfig `paths`, other than its own folder and the folders around it.
 */
async function pathImports(example: string): Promise<string[]> {
  const tsconfig = await readJson(join(example, "tsconfig.json"));
  const options = (tsconfig["compilerOptions"] ?? {}) as {
    baseUrl?: string;
    paths?: Record<string, string[]>;
  };
  const base = resolve(example, options.baseUrl ?? ".");
  const owners = await Promise.all(
    Object.values(options.paths ?? {})
      .flat()
      .map((target) => packageOf(resolve(base, target.split("*")[0]!))),
  );
  return [...new Set(owners)].filter((owner) =>
    relative(owner, example).startsWith(".."),
  );
}

/**
 * The folders of the workspace packages `dir`'s package.json depends on, and
 * of its devDependencies with `dev`: the ones its node_modules/ links to a
 * folder outside any node_modules/.
 */
async function workspaceDependencies(
  dir: string,
  dev: boolean,
): Promise<string[]> {
  const pkg = (await readJson(join(dir, "package.json"))) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  const dirs = await Promise.all(
    Object.keys({
      ...pkg.dependencies,
      ...(dev ? pkg.devDependencies : {}),
    }).map((dep) =>
      realpath(join(dir, "node_modules", dep)).catch(() => undefined),
    ),
  );
  return dirs.filter(
    (depDir) =>
      depDir !== undefined && !depDir.split(sep).includes("node_modules"),
  );
}

/**
 * The newest modification time of what an appOS example's bundle is built
 * from: the example's own files, and each workspace package it imports,
 * transitively (the example's devDependencies too, since its build runs
 * them). A package imported by name counts by its dist/, or by its source
 * when it ships source (no dist/). A package imported by path (tsconfig
 * `paths`) counts by its source.
 */
export async function newestInput(folder: string): Promise<number> {
  const example = await realpath(folder);
  const sources = new Set([example, ...(await pathImports(example))]);
  const seen = new Set<string>();
  const visit = async (dir: string): Promise<number> => {
    if (seen.has(dir)) return 0;
    seen.add(dir);
    const dist = join(dir, "dist");
    const hasDist = await exists(dist);
    const times = [
      sources.has(dir) || !hasDist ? await newestSource(dir) : 0,
      hasDist ? await newestFile(dist) : 0,
    ];
    for (const dep of await workspaceDependencies(dir, dir === example)) {
      times.push(await visit(dep));
    }
    return newest(times);
  };
  return newest(await Promise.all([...sources].map(visit)));
}

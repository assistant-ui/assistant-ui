import { readdir, readFile, realpath, stat } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";

const skipped = new Set(["node_modules", ".next"]);

/**
 * The newest modification time of the files and folders inside `dir`. A
 * folder's changes when a file in it is added, removed or renamed. `dir`'s own
 * is left out: creating its node_modules/ or .next/ changes it.
 */
async function newestFile(dir: string): Promise<number> {
  let newest = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (skipped.has(entry.name)) continue;
    const path = join(dir, entry.name);
    newest = Math.max(
      newest,
      (await stat(path)).mtimeMs,
      entry.isDirectory() ? await newestFile(path) : 0,
    );
  }
  return newest;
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
 * of its devDependencies with `dev`.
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
    Object.entries({
      ...pkg.dependencies,
      ...(dev ? pkg.devDependencies : {}),
    })
      .filter(([, range]) => range.startsWith("workspace:"))
      .map(([dep]) =>
        realpath(join(dir, "node_modules", dep)).catch(() => undefined),
      ),
  );
  return dirs.filter((depDir) => depDir !== undefined);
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
  const seen = new Set<string>();
  const visit = async (dir: string, bySource: boolean): Promise<number> => {
    if (seen.has(dir)) return 0;
    seen.add(dir);
    const dist = join(dir, "dist");
    let newest = await newestFile(
      bySource || !(await exists(dist)) ? dir : dist,
    );
    for (const dep of await workspaceDependencies(dir, dir === example)) {
      newest = Math.max(newest, await visit(dep, false));
    }
    return newest;
  };
  // Path imports go first: a package's source holds its dist/, so a package
  // imported both ways is counted by its source.
  let newest = 0;
  for (const dir of await pathImports(example)) {
    newest = Math.max(newest, await visit(dir, true));
  }
  return Math.max(newest, await visit(example, true));
}

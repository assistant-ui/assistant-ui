import { execFile } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

export type RepoSourceSnapshot = Record<string, string>;

/**
 * Callers name the files they want rather than materializing the tree, so a
 * request costs the entries it references instead of every tracked file.
 */
export type RepoSourceReader = {
  readFile(filePath: string): Promise<string | undefined>;
  readFiles(filePaths: readonly string[]): Promise<(string | undefined)[]>;
  readUnder(prefix: string): Promise<Record<string, string>>;
};

// Matches the generator's bound. Reading the tree unbounded keeps a descriptor
// open per file and exhausts a 1024 descriptor limit well before the tree ends.
const READ_CONCURRENCY = 32;

// A dot directory keeps this verbatim copy of the monorepo out of TypeScript's
// include and the bundler's module rules, which both skip dotted directories.
// Vitest discovers them, so it needs the explicit exclude in vitest.config.ts.
// Routes that read it list it in `outputFileTracingIncludes`, which
// scripts/check-repo-source-traces.mts verifies.
export function repoSourceRoot() {
  return path.join(
    /* turbopackIgnore: true */ process.cwd(),
    "generated",
    ".repo-source",
  );
}

// Farm's server output ships the snapshot without a checkout.
export function repoRoot() {
  return process.env.NODE_ENV === "production"
    ? repoSourceRoot()
    : path.join(/* turbopackIgnore: true */ process.cwd(), "..", "..");
}

/** When each file last changed, as ISO times keyed by path from the repository root. */
type RepoFileTimes = Record<string, string>;

export function repoFileTimesPath() {
  return path.join(
    /* turbopackIgnore: true */ process.cwd(),
    "generated",
    "repo-file-times.json",
  );
}

/**
 * When the files under packages/ui/src last changed. The snapshot has no git
 * history, so production reads the index generated beside it.
 */
export async function readRepoFileTimes(): Promise<RepoFileTimes> {
  if (process.env.NODE_ENV !== "production")
    return queryRepoFileTimes(repoRoot());
  try {
    return JSON.parse(
      await readFile(repoFileTimesPath(), "utf-8"),
    ) as RepoFileTimes;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      return {};
    throw error;
  }
}

/**
 * Asks git when the files under packages/ui/src last changed. Empty without
 * history, and in a shallow clone, whose oldest commit would otherwise date
 * every file it holds.
 */
export async function queryRepoFileTimes(root: string): Promise<RepoFileTimes> {
  const git = (args: string[]) =>
    promisify(execFile)("git", args, {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    }).then(({ stdout }) => stdout.trim());
  try {
    if ((await git(["rev-parse", "--is-shallow-repository"])) !== "false")
      return {};
    const log = await git([
      "log",
      "--format=%x00%cI",
      "--name-only",
      "--no-renames",
      "-z",
      "--",
      "packages/ui/src",
    ]);
    return parseRepoFileTimes(log);
  } catch {
    return {};
  }
}

export function parseRepoFileTimes(log: string): RepoFileTimes {
  const times: RepoFileTimes = {};
  for (const commit of log.slice(1).split("\0\0")) {
    const [time, ...files] = commit.split("\0");
    if (!time) continue;
    for (const entry of files) {
      const file = entry.replace(/^\n/, "");
      if (file && !Object.hasOwn(times, file)) times[file] = time;
    }
  }
  return times;
}

export function createRepoSourceReader(
  sourceRoot = repoSourceRoot(),
): RepoSourceReader {
  const reader: RepoSourceReader = {
    async readFile(filePath) {
      try {
        return await readFile(resolveWithin(sourceRoot, filePath), "utf-8");
      } catch (error) {
        if (isMissing(error)) return undefined;
        throw error;
      }
    },

    async readFiles(filePaths) {
      return mapBounded(filePaths, (filePath) => reader.readFile(filePath));
    },

    async readUnder(prefix) {
      const directory = resolveWithin(sourceRoot, prefix);
      let relativePaths: string[];

      try {
        relativePaths = await listFiles(directory);
      } catch (error) {
        if (isMissing(error)) return {};
        throw error;
      }

      const contents = await mapBounded(relativePaths, (relativePath) =>
        readFile(path.join(directory, relativePath), "utf-8"),
      );
      const files: Record<string, string> = {};

      relativePaths.forEach((relativePath, index) => {
        files[relativePath] = contents[index]!;
      });

      return files;
    },
  };

  return reader;
}

export function snapshotSourceReader(
  snapshot: RepoSourceSnapshot,
): RepoSourceReader {
  const reader: RepoSourceReader = {
    async readFile(filePath) {
      return snapshot[normalizeSourcePath(filePath)];
    },

    async readFiles(filePaths) {
      return Promise.all(
        filePaths.map((filePath) => reader.readFile(filePath)),
      );
    },

    async readUnder(prefix) {
      const sourcePrefix = `${normalizeSourcePath(prefix)}/`;
      const files: Record<string, string> = {};

      for (const snapshotPath of Object.keys(snapshot)) {
        if (!snapshotPath.startsWith(sourcePrefix)) continue;
        const relativePath = snapshotPath.slice(sourcePrefix.length);
        if (!relativePath || relativePath.startsWith("../")) continue;
        files[relativePath] = snapshot[snapshotPath]!;
      }

      return files;
    },
  };

  return reader;
}

export async function mapBounded<T, R>(
  items: readonly T[],
  run: (item: T) => Promise<R>,
  limit = READ_CONCURRENCY,
): Promise<R[]> {
  const results: R[] = new Array<R>(items.length);
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const current = index++;
      results[current] = await run(items[current]!);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => worker()),
  );

  return results;
}

// The tree mirrors the monorepo on disk, so a path that climbs out of it would
// read the deployment rather than the snapshot.
function normalizeSourcePath(relativePath: string) {
  const normalized = path.posix
    .normalize(relativePath.replaceAll("\\", "/"))
    .replace(/\/+$/, "");

  if (
    !normalized ||
    normalized.startsWith("/") ||
    normalized === "." ||
    normalized === ".." ||
    normalized.startsWith("../")
  ) {
    throw new Error(`Unsafe repo source path: ${relativePath}`);
  }

  return normalized;
}

function resolveWithin(sourceRoot: string, relativePath: string) {
  return path.join(sourceRoot, normalizeSourcePath(relativePath));
}

function isMissing(error: unknown) {
  return (
    error instanceof Error &&
    "code" in error &&
    (error.code === "ENOENT" || error.code === "ENOTDIR")
  );
}

// Level by level rather than depth first: a recursive walk serializes every
// readdir in the tree behind its predecessor, which costs more than the reads.
async function listFiles(sourceRoot: string): Promise<string[]> {
  const filePaths: string[] = [];
  let level = [{ directory: sourceRoot, prefix: "" }];

  while (level.length > 0) {
    const nextLevel: typeof level = [];

    for (let start = 0; start < level.length; start += READ_CONCURRENCY) {
      const batch = level.slice(start, start + READ_CONCURRENCY);
      const listings = await Promise.all(
        batch.map(({ directory }) =>
          readdir(directory, { withFileTypes: true }),
        ),
      );

      listings.forEach((entries, index) => {
        const { directory, prefix } = batch[index]!;

        for (const entry of entries) {
          const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;

          if (entry.isDirectory()) {
            nextLevel.push({
              directory: path.join(directory, entry.name),
              prefix: relativePath,
            });
            continue;
          }

          filePaths.push(relativePath);
        }
      });
    }

    level = nextLevel;
  }

  return filePaths;
}

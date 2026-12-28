import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { queryRepoFileTimes, repoFileTimesPath } from "../lib/repo-source.ts";
import {
  SNAPSHOT_BYTE_BUDGET,
  formatBudgetError,
} from "./source-snapshot-budget.mts";

const DOCS_ROOT = process.cwd();
const REPO_ROOT = path.resolve(DOCS_ROOT, "../..");
const OUTPUT_DIR = path.join(DOCS_ROOT, "generated");
const OUTPUT_PATH = path.join(OUTPUT_DIR, ".repo-source");
// Built registry items, which component source blocks read at request time.
// They are build output, so the snapshot of tracked files leaves them out.
const REGISTRY_DIST = path.join(DOCS_ROOT, "../registry/dist");
const REGISTRY_OUTPUT_PATH = path.join(OUTPUT_DIR, "registry");
const READ_CONCURRENCY = 32;
const WRITE_CONCURRENCY = 32;
const SOURCE_SNAPSHOT_EXCLUDE = [
  /pnpm-lock\.yaml$/,
  /package-lock\.json$/,
  /yarn\.lock$/,
  /uv\.lock$/,
  /\.png$/,
  /\.jpg$/,
  /\.jpeg$/,
  /\.gif$/,
  /\.ico$/,
  /\.svg$/,
  /\.woff2?$/,
  /\.ttf$/,
  /\.eot$/,
  /\.mp[34]$/,
  /\.webm$/,
  /\.webp$/,
  /\.pdf$/,
  /\.zip$/,
  /\.tar$/,
  /\.gz$/,
  /\/dist\//,
  /\/\.next\//,
];

async function main() {
  const files = listTrackedFiles()
    .map((filePath) => filePath.replace(/\\/g, "/"))
    .filter(
      (filePath) => !SOURCE_SNAPSHOT_EXCLUDE.some((re) => re.test(filePath)),
    );

  const snapshot = await buildSnapshot(files);
  const size = Object.values(snapshot).reduce(
    (total, contents) => total + Buffer.byteLength(contents, "utf-8"),
    0,
  );

  if (size > SNAPSHOT_BYTE_BUDGET) {
    console.error(formatBudgetError(snapshot, size));
    process.exitCode = 1;
    return;
  }

  if (process.argv.includes("--check")) return;

  if (process.env.VERCEL === "1") {
    const git = (...args: string[]) =>
      execFileSync("git", args, {
        cwd: REPO_ROOT,
        encoding: "utf8",
        timeout: 120_000,
        stdio: ["ignore", "pipe", "pipe"],
      }).trim();
    if (git("rev-parse", "--is-shallow-repository") === "true") {
      const {
        VERCEL_GIT_PROVIDER: provider,
        VERCEL_GIT_REPO_OWNER: owner,
        VERCEL_GIT_REPO_SLUG: slug,
      } = process.env;
      const remote =
        (provider === "github" || !provider) && owner && slug
          ? `https://github.com/${owner}/${slug}.git`
          : "origin";
      try {
        git(
          "fetch",
          "--quiet",
          "--no-tags",
          "--unshallow",
          "--filter=blob:none",
          remote,
          git("rev-parse", "HEAD"),
        );
      } catch (cause) {
        throw new Error("Could not restore source history for Library dates.", {
          cause,
        });
      }
    }
  }

  const index = repoFileTimesPath();
  const temp = `${index}.${process.pid}.tmp`;
  const times = await queryRepoFileTimes(REPO_ROOT);
  if (
    process.env.VERCEL === "1" &&
    files.some((file) => file.startsWith("packages/ui/src/")) &&
    !Object.keys(times).length
  ) {
    throw new Error("Cannot cache the Library snapshot without kit history.");
  }
  await fs.rm(OUTPUT_PATH, { recursive: true, force: true });
  await writeSnapshot(snapshot);
  try {
    await fs.writeFile(temp, JSON.stringify(times));
    await fs.rename(temp, index);
  } finally {
    await fs.rm(temp, { force: true });
  }

  // The registry builds before the docs (turbo's ^build). Without it there is
  // nothing to copy, and the server output step names what is missing.
  await fs.rm(REGISTRY_OUTPUT_PATH, { recursive: true, force: true });
  await fs
    .cp(REGISTRY_DIST, REGISTRY_OUTPUT_PATH, {
      recursive: true,
      filter: (source) =>
        isRegistryItem(
          path.relative(REGISTRY_DIST, source).split(path.sep).join("/"),
        ),
    })
    .catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
    });
}

// Only what readLocalRegistry reads: <name>.json and base/<name>.json. The
// registry.json indexes repeat every item, and the source files beside the
// items would fall under the docs typecheck.
function isRegistryItem(relative: string) {
  if (relative === "" || relative === "base") return true;
  return (
    /^(?:base\/)?[^/]+\.json$/.test(relative) &&
    !/(?:^|\/)registry\.json$/.test(relative)
  );
}

async function writeSnapshot(snapshot: Record<string, string>) {
  const entries = Object.entries(snapshot);
  const directories = new Set(
    entries.map(([filePath]) => path.dirname(path.join(OUTPUT_PATH, filePath))),
  );

  for (const directory of directories) {
    await fs.mkdir(directory, { recursive: true });
  }

  let index = 0;

  async function worker() {
    while (true) {
      const currentIndex = index++;
      if (currentIndex >= entries.length) return;

      const [filePath, contents] = entries[currentIndex]!;
      await fs.writeFile(path.join(OUTPUT_PATH, filePath), contents);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(WRITE_CONCURRENCY, entries.length) }, () =>
      worker(),
    ),
  );
}

async function buildSnapshot(files: string[]) {
  const snapshot: Record<string, string> = {};
  let index = 0;

  async function worker() {
    while (true) {
      const currentIndex = index++;
      if (currentIndex >= files.length) return;

      const filePath = files[currentIndex]!;
      try {
        snapshot[filePath] = await fs.readFile(
          path.join(REPO_ROOT, filePath),
          "utf-8",
        );
      } catch (error) {
        if (
          error &&
          typeof error === "object" &&
          "code" in error &&
          error.code === "ENOENT"
        ) {
          continue;
        }

        throw error;
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(READ_CONCURRENCY, files.length) }, () =>
      worker(),
    ),
  );

  return snapshot;
}

function listTrackedFiles() {
  const output = execFileSync("git", ["ls-files", "-z"], {
    cwd: REPO_ROOT,
    encoding: "utf-8",
  });

  return output.split("\0").filter(Boolean);
}

await main();

import * as fs from "node:fs";
import * as path from "node:path";
import { sync as spawnSync } from "cross-spawn";
import { detect } from "detect-package-manager";
import * as readline from "node:readline";
import { logger } from "./logger";
import { runSpawn, SpawnSignalError } from "../run-spawn";

export type PackageManagerName = "npm" | "pnpm" | "yarn" | "bun";

/**
 * The shadcn CLI version the commands run through dlx. A fixed version keeps a
 * new shadcn release from changing what `create`, `init` and `add` do; bump it
 * with the CLI.
 */
export const SHADCN_PACKAGE = "shadcn@4.24.1";

// A project can pin its own Yarn release, so the answer depends on `cwd`.
function isYarnClassic(cwd?: string): boolean {
  const { stdout } = spawnSync("yarn", ["--version"], {
    encoding: "utf8",
    cwd,
  });
  return stdout?.startsWith("1.") ?? false;
}

export function dlxCommand(
  pm: PackageManagerName,
  cwd?: string,
): [string, string[]] {
  switch (pm) {
    case "pnpm":
      return ["pnpm", ["dlx"]];
    case "yarn":
      // Yarn Classic has no `dlx`.
      return isYarnClassic(cwd) ? dlxCommand("npm") : ["yarn", ["dlx"]];
    case "bun":
      return ["bunx", []];
    case "npm":
      return ["npx", ["--yes"]];
  }
}

export function resolvePackageManager(opts: {
  useNpm?: boolean;
  usePnpm?: boolean;
  useYarn?: boolean;
  useBun?: boolean;
}): PackageManagerName | undefined {
  if (opts.useNpm) return "npm";
  if (opts.usePnpm) return "pnpm";
  if (opts.useYarn) return "yarn";
  if (opts.useBun) return "bun";
  return undefined;
}

export function askQuestion(query: string): Promise<string> {
  return new Promise((resolve) => {
    // A stream only reaches EOF once, so a run that already consumed stdin gets
    // no further `end` and an interface built over it would wait on a `close`
    // that cannot arrive. An upgrade asks up to three questions.
    if (process.stdin.readableEnded) {
      resolve("");
      return;
    }
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    // stdin at EOF (a piped or CI run) emits `close` without a `line`, so the
    // question callback alone would leave this pending forever and the process
    // would exit 0 with the remaining work silently skipped. An empty answer is
    // what pressing Enter sends, so EOF lands on the prompt's own default.
    // A final answer with no trailing newline arrives as `line` instead of
    // through the callback, and has to win over that default.
    // Ctrl-C in raw mode is delivered as this event rather than as a signal,
    // and without a listener readline answers it by closing — which the EOF
    // default would then read as approval. A cancelled prompt declines.
    let cancelled = false;
    rl.on("SIGINT", () => {
      cancelled = true;
      rl.close();
    });
    rl.on("line", resolve);
    rl.on("close", () => resolve(cancelled ? "n" : ""));
    rl.question(query, (answer) => {
      resolve(answer);
      rl.close();
    });
  });
}

export function isPackageInstalled(
  pkg: string,
  cwd: string = process.cwd(),
): boolean {
  try {
    const pkgJsonPath = path.join(cwd, "package.json");
    if (fs.existsSync(pkgJsonPath)) {
      const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8"));
      const deps = pkgJson.dependencies || {};
      const devDeps = pkgJson.devDependencies || {};
      if (deps[pkg] || devDeps[pkg]) {
        return true;
      }
    }
  } catch {
    // Fall back to node_modules check below.
  }
  const modulePath = path.join(cwd, "node_modules", ...pkg.split("/"));
  return fs.existsSync(modulePath);
}

export interface InstallCommand {
  command: string;
  args: string[];
}

export async function getInstallCommand(
  packageName: string | string[],
  cwd?: string,
): Promise<InstallCommand> {
  const pm = await detect({ cwd });
  const packages = Array.isArray(packageName) ? packageName : [packageName];
  switch (pm) {
    case "yarn":
      return { command: "yarn", args: ["add", ...packages] };
    case "pnpm":
      return { command: "pnpm", args: ["add", ...packages] };
    case "bun":
      return { command: "bun", args: ["add", ...packages] };
    default:
      return { command: "npm", args: ["install", ...packages] };
  }
}

function detectFromUserAgent(): PackageManagerName | undefined {
  const ua = process.env.npm_config_user_agent;
  if (!ua) return undefined;
  if (ua.startsWith("bun/")) return "bun";
  if (ua.startsWith("pnpm/")) return "pnpm";
  if (ua.startsWith("yarn/")) return "yarn";
  if (ua.startsWith("npm/")) return "npm";
  return undefined;
}

export async function resolvePackageManagerForCwd(
  cwd: string,
  packageManager?: PackageManagerName,
): Promise<PackageManagerName> {
  if (packageManager) return packageManager;
  const fromAgent = detectFromUserAgent();
  if (fromAgent) return fromAgent;
  try {
    return await detect({ cwd });
  } catch {
    return "npm";
  }
}

export async function installPackage(
  packageName: string,
  cwd?: string,
): Promise<boolean> {
  try {
    const { command, args } = await getInstallCommand(packageName, cwd);
    await runSpawn(command, args, cwd);
    return true;
  } catch (e) {
    if (e instanceof SpawnSignalError) throw e;
    logger.error(`Installation failed: ${String(e)}`);
    return false;
  }
}

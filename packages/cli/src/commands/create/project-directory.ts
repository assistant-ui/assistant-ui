import fs from "node:fs";
import path from "node:path";
import { logger } from "../../lib/utils/logger";

export function resolveCreateProjectDirectory(params: {
  projectDirectory?: string;
  stdinIsTTY?: boolean;
}): string | undefined {
  const { projectDirectory, stdinIsTTY = process.stdin.isTTY } = params;

  if (projectDirectory) return projectDirectory;
  if (!stdinIsTTY) return DEFAULT_PROJECT_DIRECTORY;
  return undefined;
}

const DEFAULT_PROJECT_DIRECTORY = "my-aui-app";

export const projectNamePromptOptions = {
  message: "Project name:",
  placeholder: DEFAULT_PROJECT_DIRECTORY,
  defaultValue: DEFAULT_PROJECT_DIRECTORY,
  validate: (value?: string) => {
    // Enter on an untouched prompt is how clack accepts `defaultValue`, and it
    // validates before finalize substitutes it, so an empty value has to pass
    // here or the default is unreachable.
    if (value === undefined || value === "") return undefined;
    const name = value.trim();
    if (!name) return "Project name cannot be empty";
    if (name !== value)
      return "Project name cannot start or end with whitespace";
    if (name === "." || name === "..") return "Project name cannot be . or ..";
    if (name.includes("/") || name.includes("\\"))
      return "Project name cannot contain path separators";
    return undefined;
  },
};

export function resolveProjectDirectoryGuidance(params: {
  absoluteProjectDir: string;
  cwd?: string;
  platform?: NodeJS.Platform;
}): { display: string; cdCommand: string } {
  const {
    absoluteProjectDir,
    cwd = process.cwd(),
    platform = process.platform,
  } = params;
  const isWindows = platform === "win32";
  const pathApi = isWindows ? path.win32 : path.posix;

  const relative = pathApi.relative(cwd, absoluteProjectDir);
  const escapesCwd =
    relative === ".." || relative.startsWith(`..${pathApi.sep}`);
  const display =
    relative && !escapesCwd && !pathApi.isAbsolute(relative)
      ? relative
      : absoluteProjectDir;

  const target = display.startsWith("-")
    ? `.${pathApi.sep}${display}`
    : display;
  return { display, cdCommand: `cd ${quoteForShell(target, platform)}` };
}

export function quoteForShell(
  value: string,
  platform: NodeJS.Platform = process.platform,
): string {
  const isWindows = platform === "win32";
  // Neither Windows shell has a literal quoting form the other accepts: cmd
  // reads single quotes as part of the name, and double quotes still expand
  // %VAR% there and $var in PowerShell.
  return (isWindows ? /^[\w@.:/\\+-]+$/ : /^[\w@./+-]+$/).test(value)
    ? value
    : isWindows
      ? `"${value}"`
      : `'${value.replaceAll("'", "'\\''")}'`;
}

export function validateProjectDirectory(params: {
  absoluteProjectDir: string;
  displayProjectDir: string;
}): fs.Stats | undefined {
  const { absoluteProjectDir, displayProjectDir } = params;
  let existingProjectDir: fs.Stats | undefined;
  try {
    existingProjectDir = fs.lstatSync(absoluteProjectDir);
  } catch (err: unknown) {
    const code =
      err instanceof Error ? (err as NodeJS.ErrnoException).code : undefined;
    if (code === "ENOTDIR") {
      logger.error(
        `${displayProjectDir} already exists and is not a directory`,
      );
      process.exit(1);
    } else if (code !== "ENOENT") {
      exitCannotAccess(displayProjectDir, err);
    }
  }
  if (existingProjectDir?.isSymbolicLink()) {
    logger.error(
      `${displayProjectDir} is a symbolic link; pass the directory it points to`,
    );
    process.exit(1);
  }
  if (existingProjectDir && !existingProjectDir.isDirectory()) {
    logger.error(`${displayProjectDir} already exists and is not a directory`);
    process.exit(1);
  }
  if (existingProjectDir) {
    let entries: string[];
    try {
      entries = fs.readdirSync(absoluteProjectDir);
    } catch (err: unknown) {
      exitCannotAccess(displayProjectDir, err);
    }
    if (entries.length > 0) {
      logger.error(
        `Directory ${displayProjectDir} already exists and is not empty`,
      );
      process.exit(1);
    }
  }
  return existingProjectDir;
}

function exitCannotAccess(displayProjectDir: string, err: unknown): never {
  const message = err instanceof Error ? err.message : String(err);
  logger.error(`Cannot access ${displayProjectDir}: ${message}`);
  process.exit(1);
}

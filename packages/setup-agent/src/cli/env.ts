import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { chmod, lstat, mkdir, open, realpath, unlink } from "node:fs/promises";
import { homedir, tmpdir, userInfo } from "node:os";
import path, { dirname, isAbsolute, join } from "node:path";
import { isPathWithin } from "../project-path";

const assertEnvKey = (key: string) => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
    throw new Error(`"${key}" is not an environment variable name`);
  }
};

const findAssignmentEnd = (
  lines: string[],
  startIndex: number,
  rawValue: string,
) => {
  const trimmed = rawValue.trimStart();
  const quote = trimmed[0];
  if (quote !== '"' && quote !== "'" && quote !== "`") return startIndex;
  for (let i = startIndex; i < lines.length; i++) {
    const text = i === startIndex ? trimmed : (lines[i] ?? "");
    const start = i === startIndex ? 1 : 0;
    for (let pos = start; pos < text.length; pos++) {
      if (quote === '"' && text[pos] === "\\") {
        pos++;
        continue;
      }
      if (text[pos] === quote) return i;
    }
  }
  return startIndex;
};

/** Sets `key=value` in dotenv text, replacing existing lines for the key. */
export const upsertEnvLine = (content: string, key: string, value: string) => {
  assertEnvKey(key);
  // A line break or other control character would end the line and let the
  // value write lines of its own.
  const isLineBreaking = (code: number) =>
    code < 0x20 ||
    (code >= 0x7f && code <= 0x9f) ||
    code === 0x2028 ||
    code === 0x2029;
  if ([...value].some((char) => isLineBreaking(char.charCodeAt(0)))) {
    throw new Error(`the value for ${key} must be a single line`);
  }
  const line = `${key}=${value}`;
  const lines = content === "" ? [] : content.replace(/\n$/, "").split("\n");
  const nextLines: string[] = [];
  let replaced = false;
  for (let i = 0; i < lines.length; i++) {
    const entry = lines[i] ?? "";
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(
      entry,
    );
    if (!match) {
      nextLines.push(entry);
      continue;
    }
    const endIndex = findAssignmentEnd(lines, i, match[2] ?? "");
    if (match[1] !== key) {
      nextLines.push(...lines.slice(i, endIndex + 1));
    } else if (!replaced) {
      nextLines.push(line);
      replaced = true;
    }
    i = endIndex;
  }
  if (!replaced) nextLines.push(line);
  return `${nextLines.join("\n")}\n`;
};
/**
 * Write the secret `take` returns to `file` under `key`, leaving the file
 * owner-only. The file is opened before `take` runs, because taking the
 * secret consumes it and an unwritable destination must fail while it is
 * still deposited; it is read after, so lines written meanwhile survive.
 */
export const writeEnvSecret = async (
  file: string,
  key: string,
  take: () => Promise<string>,
  projectRoot = process.cwd(),
) => {
  assertEnvKey(key);
  try {
    if ((await lstat(file)).isSymbolicLink()) {
      throw new Error(
        `${file} is a symbolic link; pass --file with its target to write there`,
      );
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  if (isPathWithin(projectRoot, file, path)) {
    const root = await realpath(projectRoot);
    const parent = await realpath(dirname(file));
    if (!isPathWithin(root, parent, path)) {
      throw new Error(`${file} has a parent directory outside the project`);
    }
  }
  const handle = await open(
    file,
    constants.O_RDWR |
      constants.O_APPEND |
      constants.O_CREAT |
      constants.O_NOFOLLOW,
    0o600,
  ).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ELOOP")
      throw new Error(
        `${file} is a symbolic link; pass --file with its target to write there`,
      );
    throw error;
  });
  try {
    await handle.chmod(0o600);
    const value = await take();
    const current = await handle.readFile("utf8");
    // Built before truncating, so a refused value leaves the file intact.
    const next = upsertEnvLine(current, key, value);
    await handle.truncate(0);
    await handle.writeFile(next);
  } finally {
    await handle.close();
  }
};

const redeemKeyDirectories = () => {
  const stateHome =
    process.platform === "win32"
      ? process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local")
      : process.env.XDG_STATE_HOME || join(homedir(), ".local", "state");
  return [
    join(stateHome, "setup-agent"),
    join(
      tmpdir(),
      `setup-agent-${process.platform === "win32" ? userInfo().username : process.getuid!()}`,
    ),
  ];
};

const checkRedeemKeyDirectory = async (directory: string) => {
  if (!isAbsolute(directory)) {
    throw new Error("state home must be an absolute path");
  }
  const info = await lstat(directory);
  if (!info.isDirectory() || info.isSymbolicLink()) {
    throw new Error(
      `redeem key directory must not be a symbolic link: ${directory}`,
    );
  }
  if (process.platform !== "win32") {
    if (info.uid !== process.getuid!()) {
      throw new Error(
        `redeem key directory must be owned by the user: ${directory}`,
      );
    }
    if ((info.mode & 0o077) !== 0) await chmod(directory, 0o700);
  }
};

const prepareRedeemKeyDirectory = async (directory: string) => {
  if (isAbsolute(directory)) {
    await mkdir(directory, { recursive: true, mode: 0o700 });
  }
  await checkRedeemKeyDirectory(directory);
};

export const saveRedeemKey = async (hash: string, key: string) => {
  let lastError: unknown;
  for (const directory of redeemKeyDirectories()) {
    const file = join(directory, `${hash}.key`);
    let created = false;
    try {
      await prepareRedeemKeyDirectory(directory);
      const handle = await open(
        file,
        constants.O_WRONLY |
          constants.O_CREAT |
          constants.O_EXCL |
          constants.O_NOFOLLOW,
        0o600,
      );
      created = true;
      try {
        await handle.writeFile(key);
      } finally {
        await handle.close();
      }
      return file;
    } catch (error) {
      if (created) await unlink(file).catch(() => {});
      lastError = error;
    }
  }
  throw lastError;
};

export const readRedeemKey = async (hash: string) => {
  if (!/^[0-9a-f]{64}$/.test(hash)) return undefined;
  for (const directory of redeemKeyDirectories()) {
    try {
      await checkRedeemKeyDirectory(directory);
      const file = join(directory, `${hash}.key`);
      const handle = await open(
        file,
        constants.O_RDONLY | constants.O_NOFOLLOW,
      );
      try {
        const info = await handle.stat();
        if (
          !info.isFile() ||
          (process.platform !== "win32" && (info.mode & 0o077) !== 0)
        ) {
          throw new Error("redeem key file must be private and regular");
        }
        const key = await handle.readFile("utf8");
        if (createHash("sha256").update(key).digest("hex") === hash) {
          return { key, file };
        }
      } finally {
        await handle.close();
      }
    } catch {
      continue;
    }
  }
  return undefined;
};

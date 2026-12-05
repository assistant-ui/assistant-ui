import { createHash, randomBytes } from "node:crypto";
import { constants, rmSync } from "node:fs";
import {
  chmod,
  lstat,
  mkdir,
  open,
  realpath,
  rename,
  stat,
  unlink,
  type FileHandle,
} from "node:fs/promises";
import { homedir, tmpdir, userInfo } from "node:os";
import path, { basename, dirname, isAbsolute, join } from "node:path";
import { isPathWithin } from "../project-path";

const assertEnvKey = (key: string) => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
    throw new Error(`"${key}" is not an environment variable name`);
  }
};

/** Sets `key=value` in dotenv text, replacing an existing line for the key. */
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
  let found = false;
  const next = lines.map((entry) => {
    if (
      /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(entry)?.[1] !== key
    ) {
      return entry;
    }
    found = true;
    return line;
  });
  if (!found) next.push(line);
  return `${next.join("\n")}\n`;
};

const readCurrentEnv = async (file: string, opened: FileHandle) => {
  const current = await open(
    file,
    constants.O_RDONLY | constants.O_NOFOLLOW,
  ).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return undefined;
    throw error;
  });
  if (current === undefined) return opened.readFile("utf8");
  try {
    return await current.readFile("utf8");
  } finally {
    await current.close();
  }
};

/**
 * Write the secret `take` returns to `file` under `key`, leaving the file
 * owner-only. The destination and its sibling temporary file are opened
 * before `take` runs, because taking the secret consumes it and an unwritable
 * destination must fail while it is still deposited.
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
  const temp = join(
    dirname(file),
    `${basename(file)}.${randomBytes(8).toString("hex")}.tmp`,
  );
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
  let tempHandle: FileHandle | undefined;
  let writeStarted = false;
  let writeCompleted = false;
  let keepTemp = false;
  const removeTempOnExit = () => {
    try {
      rmSync(temp, { force: true });
    } catch {
      return;
    }
  };
  try {
    await handle.chmod(0o600);
    tempHandle = await open(
      temp,
      constants.O_WRONLY |
        constants.O_CREAT |
        constants.O_EXCL |
        constants.O_NOFOLLOW,
      0o600,
    );
    process.once("exit", removeTempOnExit);
    const value = await take();
    const current = await readCurrentEnv(file, handle);
    const next = upsertEnvLine(current, key, value);
    writeStarted = true;
    process.off("exit", removeTempOnExit);
    await tempHandle.writeFile(next);
    writeCompleted = true;
    await tempHandle.sync();
    await tempHandle.close();
    tempHandle = undefined;
    await handle.close();
    await rename(temp, file);
  } catch (error) {
    if (writeStarted) {
      const code = (error as NodeJS.ErrnoException).code ?? String(error);
      if (
        !writeCompleted &&
        (await stat(temp).catch(() => undefined))?.size === 0
      ) {
        await unlink(temp).catch(() => {});
        throw new Error(
          `could not write ${file} (${code}); the original file is unchanged, but the secret was taken before any new content was saved`,
          { cause: error },
        );
      }
      keepTemp = true;
      throw new Error(
        writeCompleted
          ? `could not replace ${file} (${code}); the complete new content is in ${temp}`
          : `could not finish writing ${file} (${code}); ${temp} may contain partial new content`,
        { cause: error },
      );
    }
    throw error;
  } finally {
    process.off("exit", removeTempOnExit);
    if (tempHandle !== undefined) await tempHandle.close().catch(() => {});
    await handle.close().catch(() => {});
    if (!keepTemp) await unlink(temp).catch(() => {});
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

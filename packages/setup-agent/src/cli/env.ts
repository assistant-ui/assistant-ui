import { createHash, randomBytes } from "node:crypto";
import { constants, rmSync } from "node:fs";
import {
  chmod,
  type FileHandle,
  lstat,
  mkdir,
  open,
  realpath,
  rename,
  unlink,
} from "node:fs/promises";
import { homedir, tmpdir, userInfo } from "node:os";
import path, { basename, dirname, isAbsolute, join } from "node:path";
import { isPathWithin } from "../project-path";

const assertEnvKey = (key: string) => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
    throw new Error(`"${key}" is not an environment variable name`);
  }
};

const TARGET_ASSIGNMENT = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/;
const QUOTED_ASSIGNMENT =
  /^[ \t]*(?:export[ \t]+)?[\w.-]+(?:[ \t]*=[ \t]*|:[ \t]+)(['"`])/;
const TRAILING_AFTER_QUOTE = /^[ \t]*(?:#.*)?\r?$/;

const findQuotedValueEnd = (lines: string[], startIndex: number): number => {
  const startLine = lines[startIndex]!;
  const match = QUOTED_ASSIGNMENT.exec(startLine);
  if (!match) return -1;
  const quote = match[1]!;

  for (let i = startIndex; i < lines.length; i++) {
    const current = lines[i]!;
    const text = i === startIndex ? current.slice(match[0].length) : current;
    let backslashes = 0;
    for (let j = 0; j < text.length; j++) {
      const char = text[j];
      if (char === quote && backslashes % 2 === 0) {
        return TRAILING_AFTER_QUOTE.test(text.slice(j + 1)) ? i : -1;
      }
      backslashes = char === "\\" ? backslashes + 1 : 0;
    }
  }
  return -1;
};

/**
 * Sets `key=value` in dotenv text. Every existing line for the key is
 * replaced, because loaders read the last assignment and a stale duplicate
 * would otherwise win.
 */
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
  const next: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const entry = lines[i]!;
    const end = findQuotedValueEnd(lines, i);
    if (TARGET_ASSIGNMENT.exec(entry)?.[1] === key) {
      found = true;
      next.push(line);
      if (end > i) i = end;
      continue;
    }
    if (end > i) {
      for (let j = i; j <= end; j++) next.push(lines[j]!);
      i = end;
      continue;
    }
    next.push(entry);
  }
  if (!found) next.push(line);
  return `${next.join("\n")}\n`;
};

/**
 * The env file's text as the path names it now. Another writer may have
 * renamed a new file over it while the secret was taken, which `opened` no
 * longer sees. `opened` is read only when the path is gone or is not a
 * regular file; any other failure throws, so a stale read never replaces it.
 */
const readCurrentEnv = async (file: string, opened: FileHandle) => {
  const info = await lstat(file).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return undefined;
    throw error;
  });
  if (!info?.isFile()) return opened.readFile("utf8");
  const reopened = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    return await reopened.readFile("utf8");
  } finally {
    await reopened.close();
  }
};

/**
 * Writes all of `text` from the start of the file. A write can store fewer
 * bytes than asked, so it continues until every byte is stored, and throws if
 * a write stores none.
 */
const writeAllAt = async (handle: FileHandle, text: string) => {
  const data = Buffer.from(text);
  let offset = 0;
  while (offset < data.length) {
    const { bytesWritten } = await handle.write(
      data,
      offset,
      data.length - offset,
      offset,
    );
    if (bytesWritten === 0) throw new Error("no bytes were written");
    offset += bytesWritten;
  }
};

/**
 * Write the secret `take` returns to `file` under `key`, leaving the file
 * owner-only. The new content goes to a temporary file beside it that is then
 * renamed over it, so a failed write leaves the file as it was. Both are
 * opened before `take` runs, because taking the secret consumes it and an
 * unwritable destination must fail while it is still deposited; the file is
 * read after, so lines written while the secret is taken survive.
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
  const temp = join(
    dirname(file),
    `${basename(file)}.${randomBytes(8).toString("hex")}.tmp`,
  );
  // `take` ends the process when the key is refused, which skips `finally`.
  const removeTemp = () => {
    try {
      rmSync(temp, { force: true });
    } catch {
      // Exiting already; a failed cleanup must not replace the exit's error.
    }
  };
  let removeTempOnFailure = false;
  // The key's own line once the secret is taken and accepted; from then on a
  // failure must not lose it, because it cannot be taken twice.
  let keyLine: string | undefined;
  let keyLineSaved = false;
  let written = false;
  try {
    try {
      await handle.chmod(0o600);
      const tempHandle = await open(
        temp,
        constants.O_WRONLY |
          constants.O_CREAT |
          constants.O_EXCL |
          constants.O_NOFOLLOW,
        0o600,
      );
      removeTempOnFailure = true;
      process.once("exit", removeTemp);
      try {
        const value = await take();
        // Refuses a value that would add lines before anything is written.
        keyLine = upsertEnvLine("", key, value);
        const current = await readCurrentEnv(file, handle);
        await tempHandle.writeFile(upsertEnvLine(current, key, value));
        written = true;
        removeTempOnFailure = false;
        await tempHandle.sync();
      } catch (error) {
        if (keyLine !== undefined && !written) {
          // Leave the key alone in the temporary file, so it can be copied
          // over by hand.
          keyLineSaved = await tempHandle
            .truncate(0)
            .then(() => writeAllAt(tempHandle, keyLine!))
            .then(
              () => true,
              () => false,
            );
          if (keyLineSaved) removeTempOnFailure = false;
        }
        throw error;
      } finally {
        await tempHandle.close();
      }
    } finally {
      await handle.close();
    }
    await rename(temp, file);
  } catch (error) {
    if (keyLine === undefined) throw error;
    const code = (error as NodeJS.ErrnoException).code ?? String(error);
    const instead =
      "instead of running setup again, since the key cannot be taken twice";
    throw new Error(
      written
        ? `could not finish writing ${file} (${code}); its new content, with ${key}, is in ${temp}; move it over ${file} ${instead}`
        : keyLineSaved
          ? `could not write ${file} (${code}); ${temp} holds the ${key} line; copy it into ${file} ${instead}`
          : `could not write ${file} (${code}); ${key} was taken but could not be saved, so it has to be deposited again`,
      { cause: error },
    );
  } finally {
    process.off("exit", removeTemp);
    if (removeTempOnFailure) await unlink(temp).catch(() => {});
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

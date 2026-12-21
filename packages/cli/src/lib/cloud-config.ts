import {
  mkdir,
  open,
  readFile,
  link,
  rename,
  rm,
  stat,
} from "node:fs/promises";
import { constants } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { assertSafeProjectFile } from "./safe-project-file";

export type CloudProjectConfig = {
  organizationId: string;
  organizationSlug: string;
  projectId: string;
  projectSlug: string;
  harnessId: string;
  harnessOrigin: string;
  apiOrigin: string;
  workspaceId: string;
  backendUrl: string;
};

export const writeCloudFile = async (
  file: string,
  contents: string,
  options: { exclusive?: boolean; mode?: number; projectRoot: string },
): Promise<void> => {
  const { projectRoot } = options;
  assertSafeProjectFile(file, projectRoot);
  await mkdir(path.dirname(file), { recursive: true });
  assertSafeProjectFile(file, projectRoot);
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    const handle = await open(
      temporary,
      constants.O_WRONLY |
        constants.O_CREAT |
        constants.O_EXCL |
        constants.O_NOFOLLOW,
      options.mode ?? 0o600,
    );
    try {
      await handle.writeFile(contents);
    } finally {
      await handle.close();
    }
    assertSafeProjectFile(file, projectRoot);
    if (options.exclusive) await link(temporary, file);
    else await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
};

export const cloudProjectConfigPath = (directory: string): string =>
  path.join(directory, ".assistant-ui", "cloud.json");

export const readCloudProjectConfig = async (
  directory: string,
): Promise<CloudProjectConfig | null> => {
  try {
    return JSON.parse(
      await readFile(cloudProjectConfigPath(directory), "utf8"),
    ) as CloudProjectConfig;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
};

/**
 * The org and project `setup` configured for this directory or the nearest
 * parent with an `.assistant-ui/cloud.json`, for remote commands to use when
 * no --org or --project is given. A missing or unreadable file means none.
 */
export const findCloudProjectDefaults = async (
  directory: string,
): Promise<{ org?: string; project?: string } | null> => {
  for (let current = path.resolve(directory); ;) {
    try {
      const config = JSON.parse(
        await readFile(cloudProjectConfigPath(current), "utf8"),
      ) as Partial<CloudProjectConfig> | null;
      const org =
        typeof config?.organizationId === "string"
          ? config.organizationId
          : undefined;
      const project =
        typeof config?.projectId === "string" ? config.projectId : undefined;
      return org || project
        ? { ...(org && { org }), ...(project && { project }) }
        : null;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") return null;
    }
    const parent = path.dirname(current);
    if (parent === current) return null;
    current = parent;
  }
};

export const readOptionalFile = async (file: string): Promise<string> => {
  try {
    return await readFile(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw error;
  }
};

// Next.js loads .env.local with dotenv, and JSON quoting does not survive it:
// `$` is expanded inside any quotes, a final backslash swallows the closing
// quote, and U+2028 ends a line. A value must therefore be a single word from
// the alphabet the setup agent accepts for an API key, plus the brackets of an
// IPv6 host. No encoding is attempted for other values; they are refused.
const ENV_VALUE = /^[A-Za-z0-9._~+/=:@%,[\]-]+$/;

export const mergeCloudEnvironment = (
  contents: string,
  values: Record<string, string>,
): string => {
  const lines = contents.split(/\r?\n/);
  const pending = new Map(Object.entries(values));
  for (const [key, value] of pending) {
    if (!ENV_VALUE.test(value))
      throw new Error(
        `${key} has a value that cannot be written to .env.local safely.`,
      );
  }
  for (const line of lines) {
    const match = line.match(
      /^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/,
    );
    if (!match) continue;
    const key = match[1]!;
    const expected = values[key];
    if (expected === undefined) continue;
    const existing = match[2]!.trim();
    const quoted = JSON.stringify(expected);
    if (
      existing !== expected &&
      existing !== quoted &&
      existing !== `'${expected}'`
    ) {
      throw new Error(
        `${key} is already configured in .env.local. Keep your existing configuration or use a new directory.`,
      );
    }
    pending.delete(key);
  }
  if (pending.size === 0) return contents;
  const additions = [...pending].map(
    ([key, value]) => `${key}=${JSON.stringify(value)}`,
  );
  return `${contents}${contents && !contents.endsWith("\n") ? "\n" : ""}${additions.join("\n")}\n`;
};

export const writeCloudProjectConfig = async (
  directory: string,
  config: CloudProjectConfig,
  apiKey: string,
): Promise<void> => {
  const envFile = path.join(directory, ".env.local");
  const gitignoreFile = path.join(directory, ".gitignore");
  assertSafeProjectFile(envFile, directory);
  assertSafeProjectFile(gitignoreFile, directory);
  assertSafeProjectFile(cloudProjectConfigPath(directory), directory);
  const contents = await readOptionalFile(envFile);
  const environment = mergeCloudEnvironment(contents, {
    ASSISTANT_API_KEY: apiKey,
    NEXT_PUBLIC_ASSISTANT_BASE_URL: config.apiOrigin,
    NEXT_PUBLIC_ASSISTANT_HARNESS_URL: config.harnessOrigin,
    NEXT_PUBLIC_ASSISTANT_WORKSPACE_ID: config.workspaceId,
  });
  const gitignore = await readOptionalFile(gitignoreFile);
  const ignored = gitignore.split(/\r?\n/).map((line) => line.trim());
  if (!ignored.includes(".env.local") && !ignored.includes(".env*.local")) {
    await writeCloudFile(
      gitignoreFile,
      `${gitignore}${gitignore && !gitignore.endsWith("\n") ? "\n" : ""}.env.local\n`,
      {
        projectRoot: directory,
        mode: await stat(gitignoreFile)
          .then((info) => info.mode & 0o777)
          .catch((error: NodeJS.ErrnoException) => {
            if (error.code === "ENOENT") return 0o644;
            throw error;
          }),
      },
    );
  }
  await writeCloudFile(envFile, environment, { projectRoot: directory });
  await writeCloudFile(
    cloudProjectConfigPath(directory),
    `${JSON.stringify(config, null, 2)}\n`,
    { projectRoot: directory },
  );
};

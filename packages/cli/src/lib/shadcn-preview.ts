import fs from "node:fs";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { runSpawnCapture, SpawnSignalError } from "./run-spawn";
import {
  dlxCommand,
  SHADCN_PACKAGE,
  type PackageManagerName,
} from "./utils/package-manager";

export interface PreviewFile {
  /** Relative to the project. */
  path: string;
  /** `skip` is a file that is there already with the same content. */
  action: "create" | "overwrite" | "skip";
}

const runShadcn = async (
  pm: PackageManagerName,
  args: string[],
  cwd: string,
) => {
  const [command, dlxArgs] = dlxCommand(pm, cwd);
  const { code, signal, stdout, stderr } = await runSpawnCapture(
    command,
    [...dlxArgs, SHADCN_PACKAGE, ...args],
    cwd,
  );
  if (signal !== null) throw new SpawnSignalError(signal, false);
  return { code, stdout: stripVTControlCharacters(stdout), stderr };
};

const ACTIONS = {
  "+ create": "create",
  "~ overwrite": "overwrite",
  "= skip (identical)": "skip",
} as const;

/** The files in the output of `shadcn add --dry-run`; throws when it is not a complete report. */
export function parseAddPreview(output: string): PreviewFile[] {
  const files = Object.entries(ACTIONS).flatMap(([row, action]) => {
    const [marker, ...label] = row.split(" ");
    const end = ` ${label.join(" ")}`;
    return output
      .split(/\r?\n/)
      .filter((line) => line.startsWith(`│ ${marker} `) && line.endsWith(end))
      .map((line) => ({
        path: line.slice(`│ ${marker} `.length, -end.length).trimEnd(),
        action,
      }));
  });
  // shadcn leaves the section out when the items have no files.
  const count = Number(/^├ Files \((\d+)\)/m.exec(output)?.[1] ?? 0);
  if (!/^└ Run without --dry-run/m.test(output) || files.length !== count)
    throw new Error("shadcn did not say which files it would write.");
  return files;
}

/** What `shadcn add` would do to each file in a project with a components.json. Writes nothing. */
export async function previewAdd(
  pm: PackageManagerName,
  addArgs: string[],
  cwd: string,
): Promise<PreviewFile[]> {
  const { code, stdout, stderr } = await runShadcn(
    pm,
    ["add", ...addArgs, "--dry-run"],
    cwd,
  );
  if (code !== 0)
    throw new Error(
      `shadcn could not say which files it would write.\n${stdout}${stderr}`,
    );
  return parseAddPreview(stdout);
}

export interface ShadcnProject {
  frameworkName: string;
  rsc: boolean;
  typescript: boolean;
  tailwindConfig: string | null;
  tailwindCss: string | null;
  importAlias: string | null;
}

/** What shadcn detects in the project. Throws when it does not say, as in the root of a monorepo. */
export async function readShadcnProject(
  pm: PackageManagerName,
  cwd: string,
): Promise<ShadcnProject> {
  const { stdout, stderr } = await runShadcn(pm, ["info", "--json"], cwd);
  const json = /^\{[\s\S]*^\}/m.exec(stdout)?.[0];
  const info = JSON.parse(json ?? "{}") as {
    project?: ShadcnProject | null;
    message?: string;
    targets?: string[];
  };
  if (!info.project)
    throw new Error(
      `shadcn could not read the project. ${
        info.message
          ? [info.message, ...(info.targets ?? [])].join("\n  ")
          : `${stdout}${stderr}`
      }`,
    );
  return info.project;
}

/**
 * What `shadcn init --defaults` and then `shadcn add <items>` would do to each
 * file in a project without a components.json. shadcn resolves the paths
 * itself, so aliases and source folders count as in the real run. It only does
 * that with a components.json, so the one `shadcn init` would write is there
 * while it looks.
 */
export async function previewInit(
  pm: PackageManagerName,
  items: string[],
  project: ShadcnProject,
  cwd: string,
): Promise<PreviewFile[]> {
  const alias = project.importAlias;
  const configPath = path.join(cwd, "components.json");
  const config = JSON.stringify({
    style: "base-nova",
    rsc: project.rsc,
    tsx: project.typescript,
    tailwind: {
      config: project.tailwindConfig ?? "",
      css: project.tailwindCss,
      baseColor: "neutral",
      cssVariables: true,
      prefix: "",
    },
    iconLibrary: "lucide",
    aliases: {
      components: `${alias}/components`,
      ui: `${alias}/components/ui`,
      hooks: `${alias}/hooks`,
      lib: `${alias}/lib`,
      utils: `${alias}/lib/utils`,
    },
  });
  fs.writeFileSync(configPath, config, { flag: "wx" });
  let files: PreviewFile[];
  try {
    files = await previewAdd(pm, ["utils", "button", ...items], cwd);
  } finally {
    // Another program may have written its own in the meantime.
    if (
      fs.existsSync(configPath) &&
      fs.readFileSync(configPath, "utf8") === config
    )
      fs.rmSync(configPath, { force: true });
  }
  if (files.length === 0)
    throw new Error("shadcn did not say which files it would write.");
  return files;
}

/** The previewed files that are not on disk. */
export const missingFiles = (files: PreviewFile[], cwd: string) =>
  files
    .map((file) => file.path)
    .filter((file) => !fs.existsSync(path.resolve(cwd, file)));

const isThere = (file: string) => {
  try {
    fs.lstatSync(file);
    return true;
  } catch {
    return false;
  }
};
const isFolder = (file: string) =>
  fs.statSync(file, { throwIfNoEntry: false })?.isDirectory() === true;

/**
 * What stops shadcn from creating a previewed file, which the preview does not
 * tell: a file or broken link where it needs a folder, or a broken link at the
 * file's own path.
 */
export const blockingPaths = (files: PreviewFile[], cwd: string) => {
  const blocking = files
    .filter((file) => file.action === "create")
    .flatMap((file) => {
      const target = path.resolve(cwd, file.path);
      let folder = path.dirname(target);
      while (!isThere(folder)) folder = path.dirname(folder);
      if (!isFolder(folder)) return [path.relative(cwd, folder)];
      return isThere(target) ? [file.path] : [];
    });
  return [...new Set(blocking)];
};

/** The lines that list files in a message. */
export const fileList = (files: string[]) => files.map((file) => `  ${file}`);

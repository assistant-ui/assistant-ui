import fs from "node:fs";
import path from "node:path";
import { parse as parseJsonc } from "jsonc-parser";

/** True when `folder` has the components.json that `shadcn add` needs; without one it asks a question and adds nothing. */
export const isShadcnProject = (folder: string) =>
  fs.existsSync(path.join(folder, "components.json"));

const isNextProject = (folder: string) => {
  try {
    const { dependencies, devDependencies } = JSON.parse(
      fs.readFileSync(path.join(folder, "package.json"), "utf8"),
    );
    return Boolean(dependencies?.next ?? devDependencies?.next);
  } catch {
    return false;
  }
};

/**
 * True when the only import alias is the `@/*` create-next-app sets up, to the
 * project's root or to `src`. shadcn writes to where an alias leads, so with
 * any other the files it would replace cannot be told.
 */
const hasDefaultAlias = (folder: string) => {
  const file = ["tsconfig.json", "jsconfig.json"]
    .map((name) => path.join(folder, name))
    .find((name) => fs.existsSync(name));
  if (file === undefined) return false;
  const config = parseJsonc(fs.readFileSync(file, "utf8"), [], {
    allowTrailingComma: true,
  });
  const { baseUrl, paths } = config.compilerOptions;
  return (
    config.extends === undefined &&
    baseUrl === undefined &&
    ['{"@/*":["./*"]}', '{"@/*":["./src/*"]}'].includes(JSON.stringify(paths))
  );
};

/**
 * Where `init --yes` replaces a file without a question, or stops at one with
 * half of its quick start installed. Without regard to case, as the file
 * systems of macOS and Windows.
 */
const QUICK_START_PATHS =
  /^(?:app\/(?:api\/chat|assistant)|components\/(?:ui|assistant-ui)|hooks\/use-(?:attachment-src|copy-to-clipboard)|lib\/utils)(?:\.|$)/i;

/** True when nothing under `root` is in the way: no such path, and no file or link where a folder is needed. */
const hasRoomForQuickStart = (root: string) =>
  ["", "app", "app/api", "components", "hooks", "lib"].every((dir) => {
    const stat = fs.lstatSync(path.join(root, dir), { throwIfNoEntry: false });
    if (stat === undefined) return true;
    return (
      stat.isDirectory() &&
      !fs
        .readdirSync(path.join(root, dir))
        .some((name) => QUICK_START_PATHS.test(`${dir}/${name}`))
    );
  });

/**
 * True when `init --yes` can add its quick start to `folder` and replace
 * nothing: a Next.js App Router project with create-next-app's import alias,
 * no components.json and room for the files. False when that cannot be told.
 */
export const isReadyForQuickStart = (folder: string) => {
  try {
    const root = fs.realpathSync(folder);
    const src = path.join(root, "src");
    return (
      isNextProject(root) &&
      !isShadcnProject(root) &&
      hasDefaultAlias(root) &&
      [root, src].some((dir) => fs.existsSync(path.join(dir, "app"))) &&
      [root, src].every(hasRoomForQuickStart)
    );
  } catch {
    return false;
  }
};

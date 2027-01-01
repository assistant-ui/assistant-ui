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
 * True when every import alias of the project leads to its root or to `src`.
 * shadcn writes to where an alias leads, so elsewhere the files it would
 * replace cannot be told. Nor can they where the base of the aliases may come
 * from a config this one extends.
 */
const hasPlainAliases = (folder: string) => {
  const file = ["tsconfig.json", "jsconfig.json"]
    .map((name) => path.join(folder, name))
    .find((name) => fs.existsSync(name));
  if (file === undefined) return false;
  const config = parseJsonc(fs.readFileSync(file, "utf8"), [], {
    allowTrailingComma: true,
  });
  const options = config?.compilerOptions;
  const baseUrl: unknown = options?.baseUrl ?? (config?.extends ? null : ".");
  if (typeof baseUrl !== "string") return false;
  const base = path.resolve(folder, baseUrl);
  const targets = Object.entries<unknown>(options?.paths ?? {})
    .filter(([alias]) => alias.endsWith("/*"))
    .flatMap(([, target]) => target);
  return (
    targets.length > 0 &&
    targets.every(
      (target) =>
        typeof target === "string" &&
        target.endsWith("/*") &&
        ["", "src"].includes(
          path.relative(folder, path.resolve(base, target.slice(0, -1))),
        ),
    )
  );
};

/**
 * Where `init --yes` replaces a file without a question, or stops at one with
 * half of its quick start installed. Without regard to case, as the file
 * systems of macOS and Windows.
 */
const QUICK_START_PATHS =
  /^(?:app\/(?:api\/chat|assistant)|components\/(?:ui|assistant-ui)|hooks\/use-(?:attachment-src|copy-to-clipboard)|lib\/utils)(?:\.|$)/i;

const isDirectory = (dir: string) =>
  fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory() === true;

/**
 * True when `init --yes` can add its quick start to `folder` and replace
 * nothing: a Next.js App Router project with no components.json and nothing
 * at the paths above, in its root or in `src`.
 */
export const isReadyForQuickStart = (folder: string) => {
  if (
    !isNextProject(folder) ||
    isShadcnProject(folder) ||
    !hasPlainAliases(folder)
  )
    return false;
  const roots = [folder, path.join(folder, "src")];
  const entries = (root: string, dir: string) =>
    isDirectory(path.join(root, dir))
      ? fs.readdirSync(path.join(root, dir)).map((name) => `${dir}/${name}`)
      : [];
  return (
    roots.some((root) => isDirectory(path.join(root, "app"))) &&
    !roots.some((root) =>
      ["app", "app/api", "components", "hooks", "lib"]
        .flatMap((dir) => entries(root, dir))
        .some((entry) => QUICK_START_PATHS.test(entry)),
    )
  );
};

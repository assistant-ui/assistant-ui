import fs from "node:fs";
import path from "node:path";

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

/** What `init --yes` writes over without a question, or stops at with half of it installed. */
const QUICK_START_FILES =
  /^(?:app\/(?:api\/chat|assistant\.[jt]sx?)|components\/(?:ui|assistant-ui)|lib\/utils\.[jt]s)$/;

/**
 * True when `init --yes` can add its quick start to `folder`: a Next.js App
 * Router project with no components.json and none of the files it writes.
 */
export const isReadyForQuickStart = (folder: string) => {
  if (!isNextProject(folder) || isShadcnProject(folder)) return false;
  const roots = [folder, path.join(folder, "src")];
  const entries = (root: string, dir: string) => {
    try {
      return fs
        .readdirSync(path.join(root, dir))
        .map((name) => `${dir}/${name}`);
    } catch {
      return [];
    }
  };
  return (
    roots.some((root) => fs.existsSync(path.join(root, "app"))) &&
    !roots.some((root) =>
      ["app", "app/api", "components", "lib"]
        .flatMap((dir) => entries(root, dir))
        .some((entry) => QUICK_START_FILES.test(entry)),
    )
  );
};

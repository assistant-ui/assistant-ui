import fs from "node:fs";
import path from "node:path";

/** True when `folder` has the components.json that `shadcn add` needs; without one it asks a question and adds nothing. */
export const isShadcnProject = (folder: string) =>
  fs.existsSync(path.join(folder, "components.json"));

/** True when the package.json in `folder` lists Next.js, the framework `init`'s quick start is written for. */
export const isNextProject = (folder: string) => {
  try {
    const { dependencies, devDependencies } = JSON.parse(
      fs.readFileSync(path.join(folder, "package.json"), "utf8"),
    );
    return Boolean(dependencies?.next ?? devDependencies?.next);
  } catch {
    return false;
  }
};

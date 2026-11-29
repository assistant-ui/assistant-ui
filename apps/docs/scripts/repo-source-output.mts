import { cpSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

// Read through process.cwd() at request time, which the bundler cannot follow.
const RUNTIME_FILES = [
  "generated/.repo-source",
  "assets",
  "content/design.md",
  "components/diagrammatic/examples",
  "components/demo/elements",
];

/** Copies the files server code reads from disk into the Vercel function, whose root is its working directory. */
export const shipRepoSource = {
  name: "docs:ship-runtime-files",
  afterNitroBuild: ({
    root,
    outputDir,
  }: {
    root: string;
    preset: string;
    outputDir: string;
  }) => {
    // Farm moves server/ into the function directory after this hook.
    const functionRoot = path.join(outputDir, "server");
    const manifest = JSON.parse(
      readFileSync(path.join(root, "package.json"), "utf8"),
    ) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    for (const name of Object.keys({
      ...manifest.dependencies,
      ...manifest.devDependencies,
    })) {
      const destination = path.join(
        functionRoot,
        "node_modules",
        name,
        "package.json",
      );
      if (existsSync(destination)) continue;
      mkdirSync(path.dirname(destination), { recursive: true });
      cpSync(
        path.join(root, "node_modules", name, "package.json"),
        destination,
      );
    }

    for (const file of RUNTIME_FILES) {
      const source = path.join(root, file);
      if (!existsSync(source))
        throw new Error(
          `${file} is missing. Run \`pnpm generate:source-snapshot\` before \`farm build\`.`,
        );
      cpSync(source, path.join(functionRoot, file), { recursive: true });
    }
  },
};

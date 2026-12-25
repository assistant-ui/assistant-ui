import {
  copyFileSync,
  cpSync,
  existsSync,
  linkSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import path from "node:path";

// Read through process.cwd() at request time, which the bundler cannot follow.
export const RUNTIME_FILES = [
  "generated/.repo-source",
  "generated/registry",
  "generated/repo-file-times.json",
  "generated/alto-examples.json",
  "assets",
  "content/design.md",
  "components/diagrammatic/examples",
  "components/demo/elements",
];

// generate:source-snapshot deletes and rewrites this tree on every run, so the
// function can share its files; the other entries are sources an editor may
// rewrite in place, which a hard link would carry into the build output.
const LINKED_RUNTIME_FILES = new Set([
  "generated/.repo-source",
  "generated/registry",
]);
const LINK_FALLBACK_CODES = new Set(["EXDEV", "EPERM", "ENOTSUP", "EMLINK"]);

function linkTree(source: string, destination: string) {
  mkdirSync(destination, { recursive: true });
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      linkTree(from, to);
    } else if (!entry.isFile()) {
      cpSync(from, to, { verbatimSymlinks: true });
    } else {
      try {
        linkSync(from, to);
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code ?? "";
        if (!LINK_FALLBACK_CODES.has(code)) throw error;
        copyFileSync(from, to);
      }
    }
  }
}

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
          file === "generated/registry"
            ? `${file} is missing. Build @assistant-ui/shadcn-registry, then run \`pnpm generate:source-snapshot\` before \`farm build\`.`
            : file === "generated/alto-examples.json"
              ? `${file} is missing. Run \`pnpm build:alto-examples\` before \`farm build\`.`
              : `${file} is missing. Run \`pnpm generate:source-snapshot\` before \`farm build\`.`,
        );
      const destination = path.join(functionRoot, file);
      if (LINKED_RUNTIME_FILES.has(file)) {
        rmSync(destination, { recursive: true, force: true });
        linkTree(source, destination);
      } else {
        cpSync(source, destination, { recursive: true });
      }
    }
  },
};

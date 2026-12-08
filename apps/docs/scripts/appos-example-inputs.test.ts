import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { expect, it } from "vitest";
import { newestInput } from "./appos-example-inputs.mts";

const repo = resolve(import.meta.dirname, "../../..");

// A workspace shaped like the repo's: the example imports packages/ui/src
// through the tsconfig `paths` with-artifacts, with-interactables and
// with-react-hook-form use, and tw-shimmer, which ships its CSS source with no
// dist/, by name, as with-article-assistant does.
function workspace() {
  const root = mkdtempSync(join(tmpdir(), "aui-appos-inputs-"));
  const write = (file: string, content: string | object) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(
      join(root, file),
      typeof content === "string" ? content : JSON.stringify(content),
    );
  };
  const link = (from: string, to: string) => {
    mkdirSync(dirname(join(root, from)), { recursive: true });
    symlinkSync(
      relative(dirname(join(root, from)), join(root, to)),
      join(root, from),
    );
  };
  write("package.json", { private: true });
  write("examples/app/package.json", {
    dependencies: { "tw-shimmer": "workspace:*", lib: "workspace:*" },
    devDependencies: { next: "workspace:*" },
  });
  write(
    "examples/app/tsconfig.json",
    readFileSync(join(repo, "examples/with-artifacts/tsconfig.json"), "utf8"),
  );
  write("examples/app/app/page.tsx", "export default function Page() {}\n");
  link("examples/app/node_modules/tw-shimmer", "packages/tw-shimmer");
  link("examples/app/node_modules/lib", "packages/lib");
  link("examples/app/node_modules/next", "packages/next");
  write("packages/ui/package.json", {
    dependencies: { "heat-graph": "workspace:*" },
  });
  write("packages/ui/src/components/react/assistant-ui/thread.tsx", "");
  link("packages/ui/node_modules/heat-graph", "packages/heat-graph");
  write("packages/tw-shimmer/package.json", {});
  write("packages/tw-shimmer/src/index.css", "");
  for (const pkg of ["lib", "heat-graph", "next"]) {
    write(`packages/${pkg}/package.json`, {});
    write(`packages/${pkg}/src/index.ts`, "");
    write(`packages/${pkg}/dist/index.js`, "");
  }
  write("packages/lib/package.json", {
    devDependencies: { tooling: "workspace:*" },
  });
  link("packages/lib/node_modules/tooling", "packages/tooling");
  write("packages/tooling/package.json", {});
  write("packages/tooling/index.ts", "");
  return root;
}

const now = Date.now() / 1000;
const built = now + 60;

const later = now + 120;

async function newestAfter(change: (root: string) => void) {
  const root = workspace();
  try {
    const example = join(root, "examples/app");
    expect(await newestInput(example)).toBeLessThan(built * 1000);
    change(root);
    return await newestInput(example);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const touch = (file: string) => (root: string) =>
  utimesSync(join(root, file), later, later);

it.each([
  ["an edit to the example", touch("examples/app/app/page.tsx")],
  [
    "an edit to packages/ui/src",
    touch("packages/ui/src/components/react/assistant-ui/thread.tsx"),
  ],
  [
    "an edit to what packages/ui imports",
    touch("packages/heat-graph/dist/index.js"),
  ],
  ["an edit to tw-shimmer's CSS", touch("packages/tw-shimmer/src/index.css")],
  ["a rebuilt dist/", touch("packages/lib/dist/index.js")],
  [
    "a rebuilt devDependency of the example",
    touch("packages/next/dist/index.js"),
  ],
  [
    "a page is removed",
    (root: string) => {
      rmSync(join(root, "examples/app/app/page.tsx"));
      touch("examples/app/app")(root);
    },
  ],
])("rebuilds the bundle after %s", async (_, change) => {
  expect(await newestAfter(change)).toBeGreaterThan(built * 1000);
});

it.each([
  ["a source edit not yet built to dist/", touch("packages/lib/src/index.ts")],
  [
    "an edit to a dependency's devDependency",
    touch("packages/tooling/index.ts"),
  ],
  [
    // A fresh install creates node_modules/ in every package's folder.
    "a fresh install",
    (root: string) => {
      for (const dir of [
        "examples/app",
        ...readdirSync(join(root, "packages")).map((pkg) => `packages/${pkg}`),
      ]) {
        mkdirSync(join(root, dir, "node_modules"), { recursive: true });
        touch(`${dir}/node_modules`)(root);
        touch(dir)(root);
      }
    },
  ],
])("keeps the bundle after %s", async (_, change) => {
  expect(await newestAfter(change)).toBeLessThan(built * 1000);
});

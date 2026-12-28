import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { shipRepoSource } from "./repo-source-output.mts";

const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function write(root: string, file: string, contents: string) {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), contents);
}

function createApp() {
  const root = mkdtempSync(path.join(tmpdir(), "docs-ship-runtime-"));
  roots.push(root);
  write(
    root,
    "package.json",
    JSON.stringify({ dependencies: { shiki: "^4.0.0" }, devDependencies: {} }),
  );
  write(root, "node_modules/shiki/package.json", '{"name":"shiki"}');
  write(root, "generated/.repo-source/packages/ui/src/a.ts", "export {};\n");
  write(root, "generated/registry/base/thread.json", "{}\n");
  write(root, "generated/repo-file-times.json", "{}\n");
  write(root, "generated/alto-examples.json", "{}\n");
  write(root, "assets/logo.txt", "logo\n");
  write(root, "content/design.md", "# Design\n");
  write(root, "components/diagrammatic/examples/e.tsx", "export {};\n");
  write(root, "components/demo/elements/d.tsx", "export {};\n");
  return root;
}

const inode = (file: string) => statSync(file, { bigint: true }).ino;

describe("shipRepoSource", () => {
  it("links the generated snapshot into the function and copies sources", () => {
    const root = createApp();
    const outputDir = path.join(root, ".vercel/output");
    write(outputDir, "server/generated/.repo-source/stale.ts", "export {};\n");

    shipRepoSource.afterNitroBuild({ root, preset: "vercel", outputDir });

    const functionRoot = path.join(outputDir, "server");
    const snapshotFile = "generated/.repo-source/packages/ui/src/a.ts";
    expect(inode(path.join(functionRoot, snapshotFile))).toBe(
      inode(path.join(root, snapshotFile)),
    );
    const registryItem = "generated/registry/base/thread.json";
    expect(inode(path.join(functionRoot, registryItem))).toBe(
      inode(path.join(root, registryItem)),
    );
    expect(inode(path.join(functionRoot, "assets/logo.txt"))).not.toBe(
      inode(path.join(root, "assets/logo.txt")),
    );
    const fileTimes = "generated/repo-file-times.json";
    expect(inode(path.join(functionRoot, fileTimes))).not.toBe(
      inode(path.join(root, fileTimes)),
    );
    expect(() =>
      statSync(path.join(functionRoot, "generated/.repo-source/stale.ts")),
    ).toThrow();
    expect(
      statSync(
        path.join(functionRoot, "node_modules/shiki/package.json"),
      ).isFile(),
    ).toBe(true);
    expect(
      statSync(
        path.join(functionRoot, "generated/alto-examples.json"),
      ).isFile(),
    ).toBe(true);
  });

  it("names the registry build when its items are missing", () => {
    const root = createApp();
    rmSync(path.join(root, "generated/registry"), { recursive: true });

    expect(() =>
      shipRepoSource.afterNitroBuild({
        root,
        preset: "vercel",
        outputDir: path.join(root, ".vercel/output"),
      }),
    ).toThrow("Build @assistant-ui/shadcn-registry");
  });

  it("names the Alto build when its manifest is missing", () => {
    const root = createApp();
    rmSync(path.join(root, "generated/alto-examples.json"));

    expect(() =>
      shipRepoSource.afterNitroBuild({
        root,
        preset: "vercel",
        outputDir: path.join(root, ".vercel/output"),
      }),
    ).toThrow("Run `pnpm build:alto-examples`");
  });
});

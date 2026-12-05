import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";

let root: string | undefined;

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
  if (root) await rm(root, { recursive: true, force: true });
  root = undefined;
});

async function write(file: string, content: string) {
  await mkdir(path.dirname(path.join(root!, file)), { recursive: true });
  await writeFile(path.join(root!, file), content);
}

// A deployed function's working directory is its own root, where
// scripts/repo-source-output.mts puts generated/; the repository is not there.
it("reads registry items and shadcn sources from generated/ in production", async () => {
  root = await mkdtemp(path.join(tmpdir(), "component-source-"));
  await write(
    "generated/registry/base/demo.json",
    JSON.stringify({
      name: "demo",
      type: "registry:component",
      registryDependencies: ["button"],
      files: [
        {
          path: "components/assistant-ui/demo.tsx",
          content: "export const Demo = 1;",
          type: "registry:component",
          sourcePath: "packages/ui/src/demo.tsx",
        },
      ],
    }),
  );
  await write(
    "generated/.repo-source/packages/ui/src/components/react/ui/base/button.tsx",
    "export const Button = 1;\n",
  );
  vi.stubEnv("NODE_ENV", "production");
  vi.spyOn(process, "cwd").mockReturnValue(root);

  const { resolveAllComponents } = await import("./component-source");
  const resolved = await resolveAllComponents(["demo"], "base");

  expect(resolved.main.files).toMatchObject([
    {
      path: "components/assistant-ui/demo.tsx",
      content: "export const Demo = 1;",
    },
  ]);
  expect(resolved.shadcn.files).toMatchObject([
    {
      path: "components/ui/button.tsx",
      content: "export const Button = 1;\n",
      sourcePath: "packages/ui/src/components/react/ui/base/button.tsx",
    },
  ]);
});

import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { KitInstall } from "./kit-install";

const mocks = vi.hoisted(() => ({
  Flavored: ({ base }: { base: ReactNode }) => base,
  ComponentSourceFromFile: ({ file }: { file: { content: string } }) =>
    file.content,
  PackageManagerTabs: ({ packages }: { packages: string[] }) =>
    packages.join(" "),
}));

vi.mock(
  "@/components/pages/docs/contexts/flavor.server",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@/components/pages/docs/contexts/flavor.server")
    >()),
    Flavored: mocks.Flavored,
  }),
);

vi.mock(
  "@/components/pages/docs/fumadocs/install/component-source",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@/components/pages/docs/fumadocs/install/component-source")
    >()),
    ComponentSourceFromFile: mocks.ComponentSourceFromFile,
  }),
);

vi.mock(
  "@/components/pages/docs/fumadocs/install/package-manager-tabs",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@/components/pages/docs/fumadocs/install/package-manager-tabs")
    >()),
    PackageManagerTabs: mocks.PackageManagerTabs,
  }),
);

let root: string | undefined;

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  if (root) await rm(root, { recursive: true, force: true });
  root = undefined;
});

// A deployed function's working directory is its own root, where
// scripts/repo-source-output.mts puts generated/; the repository is not there.
it("reads the kit source from the repository snapshot in production", async () => {
  root = await mkdtemp(path.join(tmpdir(), "kit-install-"));
  const source = path.join(
    root,
    "generated/.repo-source/packages/ui/src/components/react/ui/base/button.tsx",
  );
  await mkdir(path.dirname(source), { recursive: true });
  await writeFile(
    source,
    'import { cva } from "class-variance-authority";\nexport const Button = cva("");\n',
  );
  vi.stubEnv("NODE_ENV", "production");
  vi.spyOn(process, "cwd").mockReturnValue(root);

  const markup = renderToStaticMarkup(<KitInstall name="button" />);

  expect(markup).toContain("export const Button = cva(&quot;&quot;);");
  expect(markup).toContain("class-variance-authority");
  expect(markup).not.toContain("not found");
});

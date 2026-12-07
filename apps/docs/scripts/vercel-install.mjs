// Vercel's install step for the docs (vercel.json installCommand, which Vercel
// caps at 256 characters). It installs the workspace packages the docs build
// needs, and each appOS example the docs embed (lib/examples.ts), which
// build:appos-examples builds with turbo.
import { execFileSync } from "node:child_process";
import { getAppOSExamples } from "../lib/examples.ts";

/** The `pnpm` arguments: the root, the docs and each appOS example, with their dependencies. */
export function installArgs() {
  const packages = [
    "@assistant-ui/monorepo",
    "@assistant-ui/docs-site",
    ...getAppOSExamples(),
  ];
  return [
    "install",
    "--frozen-lockfile",
    "--store-dir",
    "/vercel/path0/.pnpm-store",
    ...packages.flatMap((name) => ["--filter", `${name}...`]),
  ];
}

if (import.meta.main) {
  execFileSync("pnpm", installArgs(), { stdio: "inherit" });
}

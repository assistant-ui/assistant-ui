import { execFileSync } from "node:child_process";
import {
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, posix, resolve } from "node:path";
import { expect, it } from "vitest";

const repo = resolve(import.meta.dirname, "../../..");
const registry = "@assistant-ui/shadcn-registry";
const expoSource = "examples/with-expo/app/showcase/thread.tsx";
const externalSources = [
  "apps/docs/components/pages/docs/fumadocs/install/packaged-file-url.ts",
  "templates/default/app/api/chat/route.ts",
  "templates/mcp/app/api/mcp-apps/route.ts",
  "templates/mcp/app/api/request-context.ts",
  "templates/vscode/src/openai.ts",
  expoSource,
  "examples/with-cloud/app/api/chat/route.ts",
  "examples/with-generative-ui/app/api/generative-ui/route.ts",
  "examples/with-generative-ui/app/api/present/route.ts",
  "examples/with-image-generation/app/api/image/route.ts",
  "examples/with-generative-ui/app/api/request-context.ts",
  "examples/with-livekit/app/api/request-context.ts",
  "examples/with-elevenlabs-scribe/app/api/request-context.ts",
  "examples/with-mcp/app/app/api/chat/route.ts",
  "examples/with-nuxt/server/api/chat.post.ts",
  "examples/with-nuxt/server/utils/request-context.ts",
  "examples/with-react-router/app/routes/api.chat.ts",
  "examples/with-react-hook-form/lib/chatRequest.ts",
  "packages/react-hook-form/src/formTools.ts",
  "examples/with-generative-ui/lib/render-gui-tool.ts",
  "examples/with-generative-ui/lib/data-tools.ts",
  "examples/with-generative-ui/lib/models.ts",
  "templates/nuxt/server/utils/request-context.ts",
  "packages/react-google-adk/src/server/createAdkApiRoute.ts",
];

type PlannedTask = {
  taskId: string;
  hash: string;
  inputs: Record<string, string>;
  resolvedTaskDefinition: { inputs: string[] };
};

it("invalidates registry test caches when their external contract sources change", ({
  onTestFinished,
}) => {
  const root = mkdtempSync(join(tmpdir(), "aui-registry-test-inputs-"));
  onTestFinished(() =>
    rmSync(root, { recursive: true, force: true, maxRetries: 3 }),
  );
  const write = (file: string, content: string | Uint8Array) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  };
  for (const file of [
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "turbo.json",
    ".gitignore",
    "api-surface/package.json",
    ...globSync("{apps,examples,packages,templates}/*/{package,turbo}.json", {
      cwd: repo,
    }),
  ]) {
    write(file, readFileSync(join(repo, file)));
  }
  for (const file of externalSources) write(file, "export const value = 1;\n");
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: root, stdio: "pipe" });
  git("init", "--quiet");
  git("add", ".");
  git(
    "-c",
    "user.name=Cache contract",
    "-c",
    "user.email=cache@example.invalid",
    "commit",
    "-qm",
    "test inputs",
  );
  const plan = () => {
    const result = JSON.parse(
      execFileSync(
        join(repo, "node_modules/.bin/turbo"),
        ["run", "test", "test:coverage", `--filter=${registry}`, "--dry=json"],
        {
          cwd: root,
          encoding: "utf8",
          maxBuffer: 32 * 1024 * 1024,
          timeout: 30_000,
        },
      ),
    ) as { tasks: PlannedTask[] };
    const task = (name: string) =>
      result.tasks.find((t) => t.taskId === `${registry}#${name}`)!;
    const test = task("test");
    const coverage = task("test:coverage");
    expect(coverage.resolvedTaskDefinition.inputs).toEqual(
      test.resolvedTaskDefinition.inputs,
    );
    expect(coverage.inputs).toEqual(test.inputs);
    return {
      hashes: Object.fromEntries(result.tasks.map((t) => [t.taskId, t.hash])),
      inputs: test.inputs,
    };
  };
  const before = plan();
  const testTasks = ["test", "test:coverage"].map(
    (task) => `${registry}#${task}`,
  );
  for (const task of [...testTasks, `${registry}#build`]) {
    expect(before.hashes[task]).toBeTypeOf("string");
  }
  const expectInvalidated = (files: readonly string[]) => {
    const after = plan();
    for (const file of files) {
      const input = posix.relative("apps/registry", file);
      expect(after.inputs[input], file).not.toBe(before.inputs[input]);
    }
    for (const task of testTasks)
      expect(after.hashes[task], task).not.toBe(before.hashes[task]);
    expect(after.hashes[`${registry}#build`]).toBe(
      before.hashes[`${registry}#build`],
    );
  };
  for (const file of externalSources) write(file, "export const value = 2;\n");
  expectInvalidated(externalSources);
  for (const file of externalSources) write(file, "export const value = 1;\n");

  const added = "examples/with-expo/components/new-component.tsx";
  write(added, "export const component = true;\n");
  git("add", added);
  expectInvalidated([added]);
  git("rm", "--quiet", "--force", added);
  for (const directory of ["node_modules", ".next", "dist", "build"]) {
    write(`examples/with-expo/${directory}/generated.ts`, "ignored artifact");
  }
  write("apps/docs/components/unrelated.tsx", "unrelated docs edit");
  expect(plan()).toEqual(before);

  git("rm", "--quiet", expoSource);
  expectInvalidated([expoSource]);
}, 30_000);

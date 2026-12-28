import assert from "node:assert/strict";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const scriptFile = "scripts/sync-templates.sh";
const testFile = "scripts/sync-templates.test.mjs";
const workflowFile = ".github/workflows/template-sync.yaml";
const script = readFileSync(path.join(repoRoot, scriptFile), "utf8");
const workflow = readFileSync(path.join(repoRoot, workflowFile), "utf8");

const requiredMatch = (source, pattern, label) => {
  const match = source.match(pattern);
  assert.ok(match, label);
  return match;
};

const exemptCopies = [
  ...requiredMatch(
    script,
    /^EXEMPT_COPIES=\(\n([\s\S]*?)\n\)$/m,
    "copy exemptions",
  )[1].matchAll(/"([^"]+)"/g),
].map((match) => match[1]);

// A fixture repo that passes the check, with one tracked file per exemption.
const templateFixture = (t) => {
  const fixture = mkdtempSync(path.join(tmpdir(), "aui-template-sync-"));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  const write = (relative, value) => {
    const file = path.join(fixture, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, value);
  };
  mkdirSync(path.join(fixture, "scripts"));
  cpSync(path.join(repoRoot, scriptFile), path.join(fixture, scriptFile));
  for (const [, source, target] of script.matchAll(
    /^\s+"([^":]+):([^":]+)"$/gm,
  )) {
    write(source, "export const fixture = 1;\n");
    write(target, "export const fixture = 1;\n");
  }
  for (const pattern of exemptCopies) {
    write(
      pattern.replace(/^\*/, "apps/exempt").replace(/\*$/, "exempt.ts"),
      "export const exempt = 1;\n",
    );
  }
  const run = () => {
    execFileSync("git", ["add", "--all"], { cwd: fixture });
    return spawnSync("bash", [scriptFile], { cwd: fixture, encoding: "utf8" });
  };
  execFileSync("git", ["init", "--quiet"], { cwd: fixture });
  return { fixture, write, run };
};

test("cloud harness kit follows canonical sources and minimal overrides while keeping its app routes", (t) => {
  const { fixture, write, run } = templateFixture(t);
  const canonical = "export const ToolFallback = () => 2;\n";
  const previous = "export const ToolFallback = () => 1;\n";
  const override = "export const Thread = () => 'minimal';\n";
  write(
    `${sourceRoot}/components/react/assistant-ui/elements/tool-fallback.aui.tsx`,
    canonical,
  );
  write(
    `${sourceRoot}/components/react/assistant-ui/elements/thread.aui.tsx`,
    "export const Thread = () => 'full';\n",
  );
  write(
    "templates/minimal/components/assistant-ui/elements/tool-fallback.aui.tsx",
    previous,
  );
  write(
    "templates/minimal/components/assistant-ui/elements/thread.aui.tsx",
    override,
  );
  write(
    "templates/cloud-harness/components/assistant-ui/elements/tool-fallback.aui.tsx",
    previous,
  );
  write(
    "templates/cloud-harness/components/assistant-ui/elements/thread.aui.tsx",
    "export const Thread = () => 'stale';\n",
  );
  write(
    "templates/cloud-harness/app/assistant.tsx",
    "export const Assistant = () => 'shared';\n",
  );
  write(
    "templates/cloud-harness/hooks/removed.ts",
    "export const removed = true;\n",
  );
  write(
    "templates/cloud-harness/app/api/chat/route.ts",
    "export const POST = () => 'harness';\n",
  );
  const request = "export const readChatRequest = () => ({});\n";
  write("templates/default/app/api/chat-request.ts", request);
  write("templates/mcp/app/globals.css", "stale\n");
  write("bin/pnpm", "#!/bin/sh\nexit 0\n");
  execFileSync("chmod", ["+x", path.join(fixture, "bin/pnpm")]);
  const check = run();
  assert.equal(check.status, 1);
  assert.match(check.stdout, /stale mirrored cloud-harness/);
  assert.match(check.stdout, /cloud-harness kit file/);
  assert.match(check.stdout, /template mirror file/);
  assert.match(check.stdout, /templates\/mcp\/app\/globals\.css/);
  execFileSync("bash", [scriptFile, "--write"], {
    cwd: fixture,
    env: { ...process.env, PATH: `${fixture}/bin:${process.env.PATH}` },
  });
  assert.equal(
    existsSync(path.join(fixture, "templates/cloud-harness/hooks/removed.ts")),
    false,
  );
  assert.equal(
    readFileSync(path.join(fixture, "templates/mcp/app/globals.css"), "utf8"),
    "export const fixture = 1;\n",
  );
  assert.equal(
    readFileSync(
      path.join(
        fixture,
        "templates/cloud-harness/components/assistant-ui/elements/tool-fallback.aui.tsx",
      ),
      "utf8",
    ),
    canonical,
  );
  assert.equal(
    readFileSync(
      path.join(
        fixture,
        "templates/cloud-harness/components/assistant-ui/elements/thread.aui.tsx",
      ),
      "utf8",
    ),
    override,
  );
  assert.equal(
    readFileSync(
      path.join(fixture, "templates/cloud-harness/app/assistant.tsx"),
      "utf8",
    ),
    "export const Assistant = () => 'shared';\n",
  );
  assert.equal(
    readFileSync(
      path.join(fixture, "templates/cloud-harness/app/api/chat/route.ts"),
      "utf8",
    ),
    "export const POST = () => 'harness';\n",
  );
  for (const name of ["cloud", "cloud-clerk", "mcp"]) {
    const file = `templates/${name}/app/api/chat-request.ts`;
    assert.ok(check.stdout.includes(file), file);
    assert.equal(readFileSync(path.join(fixture, file), "utf8"), request);
  }
  assert.equal(run().status, 0);
});

test("a packages/ui copy that only rewrote its imports is redundant", (t) => {
  const { write, run } = templateFixture(t);
  write(
    "apps/demo/tsconfig.json",
    '{ "compilerOptions": { "paths": { "@/*": ["../../packages/ui/src/*"] } } }\n',
  );
  assert.equal(run().status, 0);
  const elements = `${sourceRoot}/components/react/assistant-ui/elements`;
  write(
    `${elements}/reasoning.tsx`,
    'import { cn } from "@/lib/utils";\n\nexport const Reasoning = () => cn("r");\n',
  );
  write(
    "apps/demo/components/reasoning.tsx",
    'import {\n  cn,\n} from "@assistant-ui/ui/lib/utils";\nimport { x } from "x";\n\nexport const Reasoning = () => cn("r");\n',
  );
  write(`${elements}/tool-group.tsx`, "export const ToolGroup = () => 1;\n");
  write(
    "apps/demo/components/tool-group.tsx",
    "export const ToolGroup = () => 2;\n",
  );
  const check = run();
  assert.equal(check.status, 1);
  assert.match(check.stdout, /redundant packages\/ui copy/);
  assert.match(check.stdout, /apps\/demo\/components\/reasoning\.tsx/);
  assert.doesNotMatch(check.stdout, /apps\/demo\/components\/tool-group\.tsx/);
});

test("a copy exemption that matches no tracked file fails the check", (t) => {
  const { fixture, run } = templateFixture(t);
  assert.equal(run().status, 0);
  const fixtureScript = path.join(fixture, scriptFile);
  writeFileSync(
    fixtureScript,
    script.replace(/^EXEMPT_COPIES=\(\n/m, '$&    "apps/removed/*"\n'),
  );
  const check = run();
  assert.equal(check.status, 1);
  assert.match(
    check.stdout,
    /1 EXEMPT_COPIES pattern\(s\) match no tracked .*\n {4}apps\/removed\/\*\n/,
  );
});

const sourceRoot = requiredMatch(
  script,
  /^UI_SRC_REL="([^"]+)"$/m,
  "tracked packages/ui source root",
)[1];
const trackedRoots = requiredMatch(
  script,
  /^done < <\(git -C "\$ROOT_DIR" ls-files -- ([^)]+)\)$/m,
  "tracked project roots",
)[1]
  .trim()
  .split(/\s+/);
const extensions = [
  ...requiredMatch(
    script,
    /case "\$rel" in\s*\n\s*([^)]*)\)/,
    "tracked source extensions",
  )[1].matchAll(/\*\.([a-z0-9]+)/g),
].map((match) => match[1]);
const readsProjectTsconfig =
  /\$ROOT_DIR\/\$\{rel%%\/\*\}\/\$name\/tsconfig\.json/.test(script);
const globToRegExp = (glob) => {
  let source = "^";
  for (let index = 0; index < glob.length;) {
    if (glob.startsWith("**/", index)) {
      source += "(?:.*/)?";
      index += 3;
    } else if (glob.startsWith("**", index)) {
      source += ".*";
      index += 2;
    } else if (glob[index] === "*") {
      source += "[^/]*";
      index += 1;
    } else {
      source += glob[index].replace(/[|\\{}()[\]^$+?.]/g, "\\$&");
      index += 1;
    }
  }
  return new RegExp(`${source}$`);
};

const globPaths = [
  ...[sourceRoot, ...trackedRoots].flatMap((root) =>
    extensions.map((extension) => `${root}/**/*.${extension}`),
  ),
  ...(readsProjectTsconfig
    ? trackedRoots.map((root) => `${root}/*/tsconfig.json`)
    : []),
];
const mirrorFiles = [
  ...new Set(
    [...script.matchAll(/^\s+"([^":]+):([^":]+)"$/gm)].flatMap((match) => [
      match[1],
      match[2],
    ]),
  ),
];
const expectedPaths = [
  scriptFile,
  testFile,
  ...globPaths,
  ...mirrorFiles.filter(
    (file) => !globPaths.some((glob) => globToRegExp(glob).test(file)),
  ),
  workflowFile,
].sort();

const parseWorkflowPathBlocks = (source) => {
  const lines = source.split(/\r?\n/);
  const blocks = [];

  for (let index = 0; index < lines.length; index += 1) {
    const pathsMatch = lines[index].match(/^([ \t]*)paths:[ \t]*$/);
    if (!pathsMatch) continue;

    const pathsIndent = pathsMatch[1].length;
    const paths = [];
    for (index += 1; index < lines.length; index += 1) {
      const itemMatch = lines[index].match(/^([ \t]*)-[ \t]+(.+?)[ \t]*$/);
      if (!itemMatch || itemMatch[1].length <= pathsIndent) break;

      const scalar = itemMatch[2];
      const quote = scalar[0];
      if ((quote === '"' || quote === "'") && scalar.at(-1) === quote) {
        paths.push(
          quote === '"'
            ? JSON.parse(scalar)
            : scalar.slice(1, -1).replaceAll("''", "'"),
        );
      } else {
        paths.push(scalar);
      }
    }
    blocks.push(paths.sort());
  }

  return blocks;
};

const workflowPathBlocks = parseWorkflowPathBlocks(workflow);

const isCovered = (file) =>
  expectedPaths.some((input) => globToRegExp(input).test(file));

test("push and pull request paths match every tracked script input", () => {
  assert.equal(workflowPathBlocks.length, 2);
  assert.deepEqual(workflowPathBlocks[0], expectedPaths);
  assert.deepEqual(workflowPathBlocks[1], expectedPaths);
});

test("workflow path parsing ignores indentation and quote style", () => {
  assert.deepEqual(
    parseWorkflowPathBlocks(
      `on:\n  pull_request:\n    paths:\n        - unquoted\n        - 'single-quoted'\n        - "double-quoted"\n`,
    ),
    [["double-quoted", "single-quoted", "unquoted"]],
  );
});

test("tracked directories and mirrors are covered by the workflow", () => {
  const sourceDirectories = [
    ...script.matchAll(/^[A-Z][A-Z_]*_DIR="\$ROOT_DIR\/([^"]+)"$/gm),
  ].map((match) => match[1]);
  for (const directory of sourceDirectories) {
    assert.ok(
      extensions.some((extension) =>
        isCovered(`${directory}/input.${extension}`),
      ),
      `${directory} is not covered`,
    );
  }

  const mirrors = requiredMatch(
    script,
    /^REGISTRY_MIRRORS=\(\n([\s\S]*?)^\)$/m,
    "registry mirrors",
  )[1];
  for (const match of mirrors.matchAll(/^\s*"([^"]+):([^"]+)"$/gm)) {
    assert.ok(isCovered(match[1]), `${match[1]} is not covered`);
    assert.ok(isCovered(match[2]), `${match[2]} is not covered`);
  }

  if (readsProjectTsconfig) {
    for (const root of trackedRoots) {
      assert.ok(
        isCovered(`${root}/project/tsconfig.json`),
        `${root} project tsconfig.json is not covered`,
      );
    }
  }
});

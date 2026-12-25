import { execFile } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const DOCS = path.join(ROOT, "apps/docs");

export type FrameworkBlock = {
  page: string;
  line: number;
  lang: "vue" | "svelte";
  title: string;
  code: string;
};

export type FrameworkBlockResult = FrameworkBlock & {
  errors: string[];
};

type CompanionBlock = {
  lang: "ts" | "tsx";
  title: string;
  code: string;
};

const FENCE = /^(\s*)(`{3,}|~{3,})\s*([\w-]*)(.*)$/;

export function extractTitledBlocks(
  page: string,
  source: string,
): { blocks: FrameworkBlock[]; companions: CompanionBlock[] } {
  const lines = source.split("\n");
  const blocks: FrameworkBlock[] = [];
  const companions: CompanionBlock[] = [];
  for (let i = 0; i < lines.length; i++) {
    const open = FENCE.exec(lines[i]!);
    if (!open) continue;
    const [, indent, fence, lang, meta] = open as unknown as string[];
    const body: string[] = [];
    let j = i + 1;
    for (; j < lines.length; j++) {
      const line = lines[j]!;
      const trimmed = line.trim();
      if (
        trimmed.startsWith(fence![0]!.repeat(fence!.length)) &&
        /^[`~]+$/.test(trimmed) &&
        trimmed[0] === fence![0]
      )
        break;
      body.push(line.startsWith(indent!) ? line.slice(indent!.length) : line);
    }
    const title = /title="([^"]+)"/.exec(meta!)?.[1];
    const fragment = /(^|\s)fragment(\s|$)/.test(meta!);
    if (title && !fragment) {
      if (lang === "vue" || lang === "svelte") {
        blocks.push({
          page,
          line: i + 2,
          lang,
          title,
          code: body.join("\n"),
        });
      } else if (lang === "ts" || lang === "tsx" || lang === "typescript") {
        companions.push({
          lang: lang === "tsx" || title.endsWith(".tsx") ? "tsx" : "ts",
          title,
          code: body.join("\n"),
        });
      }
    }
    i = j;
  }
  return { blocks, companions };
}

function workspacePackages() {
  const found = new Map<string, string>();
  for (const group of ["packages", "examples", "templates", "apps"]) {
    const dir = path.join(ROOT, group);
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const manifest = path.join(dir, entry.name, "package.json");
      if (!existsSync(manifest)) continue;
      const { name } = JSON.parse(readFileSync(manifest, "utf8"));
      if (name && !found.has(name)) found.set(name, path.join(dir, entry.name));
    }
  }
  return found;
}

function docsBuildClosure(workspace: Map<string, string>) {
  const seen = new Set<string>();
  const queue = ["@assistant-ui/docs-site"];
  while (queue.length) {
    const name = queue.pop()!;
    if (seen.has(name) || !workspace.has(name)) continue;
    seen.add(name);
    const manifest = JSON.parse(
      readFileSync(path.join(workspace.get(name)!, "package.json"), "utf8"),
    );
    const fields =
      name === "@assistant-ui/docs-site"
        ? ["dependencies", "devDependencies"]
        : ["dependencies"];
    for (const field of fields)
      for (const [dep, version] of Object.entries(manifest[field] ?? {}))
        if (String(version).startsWith("workspace:")) queue.push(dep);
  }
  return seen;
}

type Location = "docs" | { link: string } | { src: string } | undefined;

function locatePackage(
  name: string,
  workspace: Map<string, string>,
  closure: Set<string>,
): Location {
  if (existsSync(path.join(DOCS, "node_modules", name, "package.json")))
    return "docs";
  if (workspace.has(name))
    return closure.has(name)
      ? { link: workspace.get(name)! }
      : { src: path.join(workspace.get(name)!, "src") };
  for (const member of workspace.values()) {
    const candidate = path.join(member, "node_modules", name);
    if (existsSync(path.join(candidate, "package.json")))
      return { link: candidate };
  }
  for (const member of workspace.values()) {
    const types = path.join(
      member,
      "node_modules/@types",
      name.startsWith("@") ? name.slice(1).replace("/", "__") : name,
    );
    if (existsSync(path.join(types, "package.json"))) return { link: types };
  }
  return undefined;
}

function findTool(
  binRelative: string,
  workspace: Map<string, string>,
): { bin: string; typescriptDir: string } {
  const dirs = [DOCS, ...workspace.values()];
  for (const dir of dirs) {
    const bin = path.join(dir, "node_modules", binRelative);
    const tsPkg = path.join(dir, "node_modules/typescript/package.json");
    if (!existsSync(bin) || !existsSync(tsPkg)) continue;
    const { name, version } = JSON.parse(readFileSync(tsPkg, "utf8")) as {
      name?: string;
      version?: string;
    };
    const major = Number(version?.split(".")[0] ?? 0);
    if (name === "@typescript/typescript6" || (major >= 5 && major < 7)) {
      return { bin, typescriptDir: path.join(dir, "node_modules/typescript") };
    }
  }
  throw new Error(
    `Could not locate ${binRelative} with TypeScript 5/6 in workspace`,
  );
}

const isBare = (specifier: string) =>
  !specifier.startsWith(".") &&
  !specifier.startsWith("/") &&
  !specifier.startsWith("@/") &&
  !specifier.startsWith("~/") &&
  !specifier.startsWith("$");

const packageName = (specifier: string) =>
  specifier.startsWith("@")
    ? specifier.split("/").slice(0, 2).join("/")
    : specifier.split("/")[0]!;

const IMPORT_RE =
  /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;

function extractSpecifiers(code: string): string[] {
  const found: string[] = [];
  for (const match of code.matchAll(IMPORT_RE)) {
    if (match[1]) found.push(match[1]);
  }
  return found;
}

const slug = (page: string) =>
  page
    .replace(/^apps\/docs\/content\//, "")
    .replace(/\.mdx?$/, "")
    .replace(/[^\w/-]+/g, "_");

function sanitizeRel(title: string): string {
  return title
    .split("/")
    .filter((part) => part && part !== "." && part !== "..")
    .join("/");
}

export async function checkVueSvelteBlocks(
  pages: string[],
  read: (page: string) => string = (page) =>
    readFileSync(path.join(ROOT, page), "utf8"),
): Promise<{
  results: FrameworkBlockResult[];
  checkerErrors: string[];
  ms: number;
}> {
  const started = Date.now();
  const dir = mkdtempSync(path.join(tmpdir(), "docs-vue-svelte-blocks-"));
  try {
    const workspace = workspacePackages();
    const closure = docsBuildClosure(workspace);
    const vueTool = findTool("vue-tsc/bin/vue-tsc.js", workspace);
    const svelteTool = findTool("svelte-check/bin/svelte-check", workspace);

    const located = new Map<string, Location>();
    const ensurePkg = (name: string) => {
      if (!located.has(name))
        located.set(name, locatePackage(name, workspace, closure));
    };
    for (const base of [
      "vue",
      "svelte",
      "@types/node",
      "markdown-it",
      "@types/markdown-it",
    ]) {
      ensurePkg(base);
    }

    const allBlocks: FrameworkBlock[] = [];
    const fileToBlock = new Map<string, FrameworkBlock>();
    const vuePages: { pageDir: string; tsconfig: string }[] = [];
    const sveltePages: { pageDir: string; tsconfig: string }[] = [];

    for (const page of pages) {
      const { blocks, companions } = extractTitledBlocks(page, read(page));
      if (!blocks.length) continue;
      allBlocks.push(...blocks);

      const pageDir = path.join(dir, "pages", slug(page));
      mkdirSync(pageDir, { recursive: true });

      const usedFiles = new Set<string>();
      const writtenFiles = new Set<string>();
      const pageSpecifiers = new Set<string>();
      const vueFiles: string[] = [];
      const svelteFiles: string[] = [];
      const companionFiles: string[] = [];

      const writeBlockFile = (relRaw: string, code: string) => {
        let rel = sanitizeRel(relRaw);
        let file = path.join(pageDir, rel);
        let n = 0;
        while (usedFiles.has(file)) {
          n++;
          file = path.join(pageDir, rel.replace(/(\.\w+)$/, `.__${n}$1`));
        }
        if (!file.startsWith(`${dir}${path.sep}`))
          throw new Error(`refusing to write outside ${dir}: ${file}`);
        usedFiles.add(file);
        writtenFiles.add(file);
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, code);
        for (const spec of extractSpecifiers(code)) pageSpecifiers.add(spec);
        return file;
      };

      for (const block of blocks) {
        const file = writeBlockFile(block.title, block.code);
        fileToBlock.set(file, block);
        if (block.lang === "vue") vueFiles.push(file);
        else svelteFiles.push(file);
      }

      const referencedAppStems = new Set<string>();
      for (const spec of pageSpecifiers) {
        if (spec.startsWith("~/") || spec.startsWith("@/")) {
          referencedAppStems.add(spec.slice(2));
        }
      }

      for (const companion of companions) {
        const clean = sanitizeRel(companion.title);
        const withoutApp = clean.replace(/^app\//, "").replace(/\.tsx?$/, "");
        if (
          referencedAppStems.has(withoutApp) ||
          referencedAppStems.has(clean.replace(/\.tsx?$/, ""))
        ) {
          const file = writeBlockFile(companion.title, companion.code);
          companionFiles.push(file);
        }
      }

      const stubModules = new Set<string>();
      for (const spec of pageSpecifiers) {
        if (isBare(spec)) {
          if (!spec.startsWith("node:")) ensurePkg(packageName(spec));
          continue;
        }
        if (spec.startsWith("$")) {
          stubModules.add(spec);
          continue;
        }
        if (spec.startsWith("~/") || spec.startsWith("@/")) {
          const stem = spec.slice(2);
          const candidates = [
            path.join(pageDir, "app", stem),
            path.join(pageDir, "app", `${stem}.ts`),
            path.join(pageDir, "app", `${stem}.tsx`),
            path.join(pageDir, stem),
            path.join(pageDir, `${stem}.ts`),
            path.join(pageDir, `${stem}.tsx`),
          ];
          if (!candidates.some((c) => writtenFiles.has(c))) {
            stubModules.add(spec);
          }
        }
      }

      if (stubModules.size) {
        writeFileSync(
          path.join(pageDir, "reader-stubs.d.ts"),
          [...stubModules]
            .sort()
            .map((spec) =>
              spec.endsWith(".vue")
                ? `declare module ${JSON.stringify(spec)} {\n  const component: import("vue").DefineComponent<{}, {}, any>;\n  export default component;\n}`
                : `declare module ${JSON.stringify(spec)};`,
            )
            .join("\n"),
        );
      }

      const paths: Record<string, string[]> = {
        "~/*": ["./app/*", "./*"],
        "@/*": ["./app/*", "./*"],
      };
      for (const [name, where] of located) {
        if (!where || where === "docs" || !("src" in where)) continue;
        const src = path.relative(pageDir, where.src);
        paths[name] = [`${src}/index`];
        paths[`${name}/*`] = [`${src}/*`];
      }

      const commonFiles = [
        ...(stubModules.size ? ["reader-stubs.d.ts"] : []),
        ...companionFiles.map((f) => path.relative(pageDir, f)),
      ];

      if (vueFiles.length) {
        const tsconfig = path.join(pageDir, "tsconfig.vue.json");
        writeFileSync(
          tsconfig,
          JSON.stringify({
            compilerOptions: {
              target: "ES2022",
              lib: ["dom", "dom.iterable", "esnext"],
              module: "esnext",
              moduleResolution: "bundler",
              jsx: "preserve",
              strict: true,
              skipLibCheck: true,
              noEmit: true,
              resolveJsonModule: true,
              types: ["node"],
              paths,
            },
            files: [
              ...commonFiles,
              ...vueFiles.map((f) => path.relative(pageDir, f)),
            ],
          }),
        );
        vuePages.push({ pageDir, tsconfig });
      }

      if (svelteFiles.length) {
        const tsconfig = path.join(pageDir, "tsconfig.svelte.json");
        writeFileSync(
          tsconfig,
          JSON.stringify({
            compilerOptions: {
              target: "ES2022",
              lib: ["dom", "dom.iterable", "esnext"],
              module: "esnext",
              moduleResolution: "bundler",
              strict: true,
              skipLibCheck: true,
              noEmit: true,
              resolveJsonModule: true,
              types: ["node"],
              paths,
            },
            files: [
              ...commonFiles,
              ...svelteFiles.map((f) => path.relative(pageDir, f)),
            ],
          }),
        );
        sveltePages.push({ pageDir, tsconfig });
      }
    }

    const modules = path.join(dir, "node_modules");
    mkdirSync(modules, { recursive: true });
    symlinkSync(vueTool.typescriptDir, path.join(modules, "typescript"), "dir");
    const docsModules = path.join(DOCS, "node_modules");
    for (const entry of readdirSync(docsModules, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || entry.name === "typescript") continue;
      const src = path.join(docsModules, entry.name);
      if (entry.name.startsWith("@")) {
        const scopeDir = path.join(modules, entry.name);
        mkdirSync(scopeDir, { recursive: true });
        for (const scoped of readdirSync(src, { withFileTypes: true })) {
          if (scoped.name.startsWith(".")) continue;
          symlinkSync(
            path.join(src, scoped.name),
            path.join(scopeDir, scoped.name),
            "dir",
          );
        }
      } else {
        symlinkSync(src, path.join(modules, entry.name), "dir");
      }
    }
    for (const [name, where] of located) {
      if (!where || where === "docs" || !("link" in where)) continue;
      const link = path.join(modules, name);
      if (existsSync(link)) continue;
      mkdirSync(path.dirname(link), { recursive: true });
      symlinkSync(where.link, link, "dir");
    }

    const errorsByBlock = new Map<FrameworkBlock, string[]>();
    const checkerErrors: string[] = [];

    const runVueTsc = (tsconfig: string) =>
      new Promise<string>((resolve, reject) => {
        execFile(
          process.execPath,
          [vueTool.bin, "--noEmit", "-p", tsconfig, "--pretty", "false"],
          { cwd: dir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
          (error, stdout, stderr) => {
            const code = (error as { code?: unknown } | null)?.code;
            if (error && !(code === 1 || code === 2))
              reject(new Error(`vue-tsc failed: ${error.message}\n${stderr}`));
            else if (error && !/error TS\d+/.test(stdout))
              reject(new Error(`vue-tsc exited ${code}: ${stderr}\n${stdout}`));
            else resolve(stdout);
          },
        );
      });

    const runSvelteCheck = (pageDir: string, tsconfig: string) =>
      new Promise<string>((resolve, reject) => {
        execFile(
          process.execPath,
          [
            svelteTool.bin,
            "--workspace",
            pageDir,
            "--tsconfig",
            tsconfig,
            "--threshold",
            "error",
            "--output",
            "machine-verbose",
          ],
          { cwd: dir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
          (error, stdout, stderr) => {
            const code = (error as { code?: unknown } | null)?.code;
            if (error && code !== 1)
              reject(
                new Error(`svelte-check failed: ${error.message}\n${stderr}`),
              );
            else if (!/^\d+ COMPLETED /m.test(stdout))
              reject(
                new Error(`svelte-check exited ${code}: ${stderr}\n${stdout}`),
              );
            else resolve(stdout);
          },
        );
      });

    const vueQueue = [...vuePages];
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        for (let next = vueQueue.shift(); next; next = vueQueue.shift()) {
          const output = await runVueTsc(next.tsconfig);
          let current: string[] | undefined;
          let currentBlock: FrameworkBlock | undefined;
          for (const line of output.split("\n")) {
            const match = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/.exec(
              line,
            );
            if (match) {
              const file = path.resolve(dir, match[1]!);
              const block = fileToBlock.get(file);
              if (!block) {
                current = undefined;
                currentBlock = undefined;
                if (file.startsWith(dir) && !file.endsWith(".ts"))
                  checkerErrors.push(line);
                continue;
              }
              const list = errorsByBlock.get(block) ?? [];
              list.push(
                `${block.line + Number(match[2]) - 1}:${match[3]} ${match[4]} ${match[5]}`,
              );
              errorsByBlock.set(block, list);
              current = list;
              currentBlock = block;
            } else if (/error TS\d+/.test(line)) {
              current = undefined;
              currentBlock = undefined;
              checkerErrors.push(line);
            } else if (current && currentBlock && line.startsWith("  ")) {
              current[current.length - 1] += `\n${line}`;
            }
          }
        }
      }),
    );

    const svelteQueue = [...sveltePages];
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        for (let next = svelteQueue.shift(); next; next = svelteQueue.shift()) {
          const output = await runSvelteCheck(next.pageDir, next.tsconfig);
          for (const line of output.split("\n")) {
            const space = line.indexOf(" ");
            if (space === -1) continue;
            const payload = line.slice(space + 1);
            if (!payload.startsWith("{")) continue;
            const diag = JSON.parse(payload) as {
              type: string;
              filename: string;
              start: { line: number; character: number };
              message: string;
              code?: number | string;
            };
            if (diag.type !== "ERROR") continue;
            const file = path.resolve(next.pageDir, diag.filename);
            const block = fileToBlock.get(file);
            if (!block) {
              if (file.startsWith(dir))
                checkerErrors.push(`${diag.filename}: ${diag.message}`);
              continue;
            }
            const list = errorsByBlock.get(block) ?? [];
            const codeStr = diag.code !== undefined ? `TS${diag.code} ` : "";
            list.push(
              `${block.line + diag.start.line}:${diag.start.character + 1} ${codeStr}${diag.message}`,
            );
            errorsByBlock.set(block, list);
          }
        }
      }),
    );

    return {
      results: allBlocks.map((block) => ({
        ...block,
        errors: errorsByBlock.get(block) ?? [],
      })),
      checkerErrors,
      ms: Date.now() - started,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

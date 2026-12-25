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
import { ts } from "ts-morph";
import {
  DOCS,
  docsBuildClosure,
  extractFences,
  isBare,
  type Location,
  locatePackage,
  packageName,
  READER_FILE,
  ROOT,
  sanitizeTitle,
  slug,
  workspacePackages,
} from "./ts-blocks";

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

export function extractTitledBlocks(
  page: string,
  source: string,
): { blocks: FrameworkBlock[]; companions: CompanionBlock[] } {
  const blocks: FrameworkBlock[] = [];
  const companions: CompanionBlock[] = [];
  for (const fence of extractFences(source)) {
    if (!fence.title || fence.fragment) continue;
    if (fence.lang === "vue" || fence.lang === "svelte") {
      blocks.push({
        page,
        line: fence.line,
        lang: fence.lang,
        title: fence.title,
        code: fence.code,
      });
    } else if (
      fence.lang === "ts" ||
      fence.lang === "tsx" ||
      fence.lang === "typescript"
    ) {
      companions.push({
        lang:
          fence.lang === "tsx" || fence.title.endsWith(".tsx") ? "tsx" : "ts",
        title: fence.title,
        code: fence.code,
      });
    }
  }
  return { blocks, companions };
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

const IMPORT_RE =
  /\bimport\s*\(\s*["']([^"']+)["']\s*\)|(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;
const DYNAMIC_IMPORT_RE = /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;
const SCRIPT_TAG_RE = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;

type ImportedSpecifier = {
  specifier: string;
  names: string[];
  isDefault: boolean;
  namespace: boolean;
};

function collectScriptImports(
  text: string,
  isTsx: boolean,
  out: ImportedSpecifier[],
) {
  const sf = ts.createSourceFile(
    isTsx ? "script.tsx" : "script.ts",
    text,
    ts.ScriptTarget.Latest,
    false,
    isTsx ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const pushNamed = (
    specifier: string,
    elements: readonly (ts.ImportSpecifier | ts.ExportSpecifier)[],
    isDefault: boolean,
    namespace: boolean,
  ) => {
    const names: string[] = [];
    for (const element of elements) {
      if (element.propertyName && !ts.isIdentifier(element.propertyName)) {
        namespace = true;
        continue;
      }
      const original = (element.propertyName ?? element.name).text;
      if (original === "default") isDefault = true;
      else names.push(original);
    }
    out.push({ specifier, names, isDefault, namespace });
  };
  for (const statement of sf.statements) {
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      const clause = statement.importClause;
      const bindings = clause?.namedBindings;
      pushNamed(
        statement.moduleSpecifier.text,
        bindings && ts.isNamedImports(bindings) ? bindings.elements : [],
        Boolean(clause?.name),
        Boolean(bindings && ts.isNamespaceImport(bindings)),
      );
    } else if (
      ts.isExportDeclaration(statement) &&
      statement.moduleSpecifier &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      const clause = statement.exportClause;
      if (!clause || ts.isNamespaceExport(clause)) {
        out.push({
          specifier: statement.moduleSpecifier.text,
          names: [],
          isDefault: false,
          namespace: true,
        });
      } else {
        pushNamed(
          statement.moduleSpecifier.text,
          clause.elements,
          false,
          false,
        );
      }
    }
  }
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length > 0 &&
      ts.isStringLiteral(node.arguments[0]!)
    ) {
      out.push({
        specifier: node.arguments[0].text,
        names: [],
        isDefault: false,
        namespace: true,
      });
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    ) {
      out.push({
        specifier: node.argument.literal.text,
        names: [],
        isDefault: false,
        namespace: true,
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

function extractImports(file: string, code: string): ImportedSpecifier[] {
  const out: ImportedSpecifier[] = [];
  if (file.endsWith(".vue") || file.endsWith(".svelte")) {
    for (const match of code.matchAll(SCRIPT_TAG_RE)) {
      collectScriptImports(
        match[2]!,
        /\blang\s*=\s*["'][^"']*tsx/i.test(match[1]!),
        out,
      );
    }
    const template = code.replace(SCRIPT_TAG_RE, "");
    for (const match of template.matchAll(DYNAMIC_IMPORT_RE)) {
      if (match[1]) {
        out.push({
          specifier: match[1],
          names: [],
          isDefault: false,
          namespace: true,
        });
      }
    }
  } else {
    collectScriptImports(code, file.endsWith(".tsx"), out);
  }
  return out;
}

function replaceSpecifiers(
  code: string,
  replacements: Map<string, string>,
): string {
  if (!replacements.size) return code;
  return code.replace(IMPORT_RE, (full, g1?: string, g2?: string) => {
    const spec = g1 ?? g2;
    const next = spec ? replacements.get(spec) : undefined;
    if (!spec || !next) return full;
    const idx = full.lastIndexOf(spec);
    return `${full.slice(0, idx - 1)}${JSON.stringify(next)}${full.slice(idx + spec.length + 1)}`;
  });
}

const RESOLVE_SUFFIXES = [
  "",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".vue",
  ".svelte",
  "/index.ts",
  "/index.tsx",
  "/index.mts",
  "/index.cts",
  "/index.vue",
  "/index.svelte",
];

const JS_EXTENSION_MAP: [RegExp, string[]][] = [
  [/\.js$/, [".ts", ".tsx"]],
  [/\.jsx$/, [".tsx"]],
  [/\.mjs$/, [".mts"]],
  [/\.cjs$/, [".cts"]],
];

function normalizeFrameworkRel(title: string, lang: "vue" | "svelte"): string {
  const rel = sanitizeTitle(title) || "__block";
  return rel.endsWith(`.${lang}`) ? rel : `${rel}.${lang}`;
}

function normalizeCompanionRel(title: string, lang: "ts" | "tsx"): string {
  let rel = sanitizeTitle(title) || "__block";
  if (!/\.(tsx?|mts|cts)$/.test(rel)) rel = `${rel}.${lang}`;
  if (lang === "tsx") rel = rel.replace(/\.(ts|mts|cts)$/, ".tsx");
  return rel;
}

function candidateBases(
  pageDir: string,
  fromFile: string,
  spec: string,
): string[] {
  if (spec.startsWith("~/") || spec.startsWith("@/")) {
    const sub = spec.slice(2);
    return [path.join(pageDir, "app", sub), path.join(pageDir, sub)];
  }
  if (spec.startsWith(".")) {
    return [path.resolve(path.dirname(fromFile), spec)];
  }
  if (spec.startsWith("/")) {
    return [path.join(pageDir, spec.slice(1))];
  }
  return [];
}

function expandCandidatePaths(base: string): string[] {
  const clean = base.replace(/\/+$/, "");
  const out = RESOLVE_SUFFIXES.map((suffix) => clean + suffix);
  for (const [pattern, replacements] of JS_EXTENSION_MAP) {
    if (pattern.test(clean)) {
      for (const ext of replacements) out.push(clean.replace(pattern, ext));
    }
  }
  return out;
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
    const companionFileSet = new Set<string>();
    const vuePages: { pageDir: string; tsconfig: string }[] = [];
    const sveltePages: { pageDir: string; tsconfig: string }[] = [];

    for (const page of pages) {
      const { blocks, companions } = extractTitledBlocks(page, read(page));
      if (!blocks.length) continue;
      allBlocks.push(...blocks);

      const pageDir = path.join(dir, "pages", slug(page));
      mkdirSync(pageDir, { recursive: true });

      const usedFiles = new Set<string>();
      const vueFiles: string[] = [];
      const svelteFiles: string[] = [];
      const companionFiles: string[] = [];

      const allocFile = (rel: string) => {
        let file = path.join(pageDir, rel);
        let n = 0;
        while (usedFiles.has(file)) {
          n++;
          file = path.join(pageDir, rel.replace(/(\.\w+)$/, `.__${n}$1`));
        }
        if (!file.startsWith(`${dir}${path.sep}`))
          throw new Error(`refusing to write outside ${dir}: ${file}`);
        usedFiles.add(file);
        return file;
      };

      const writtenBlockFiles = new Set<string>();
      const blockEntries: {
        block: FrameworkBlock;
        file: string;
        imports: ImportedSpecifier[];
      }[] = [];
      for (const block of blocks) {
        const file = allocFile(normalizeFrameworkRel(block.title, block.lang));
        fileToBlock.set(file, block);
        writtenBlockFiles.add(file);
        if (block.lang === "vue") vueFiles.push(file);
        else svelteFiles.push(file);
        blockEntries.push({
          block,
          file,
          imports: extractImports(file, block.code),
        });
      }

      const companionByPath = new Map<string, CompanionBlock[]>();
      for (const companion of companions) {
        const canonical = path.join(
          pageDir,
          normalizeCompanionRel(companion.title, companion.lang),
        );
        const list = companionByPath.get(canonical) ?? [];
        list.push(companion);
        companionByPath.set(canonical, list);
      }

      const resolvePageModule = (
        fromFile: string,
        spec: string,
      ):
        | { kind: "block"; file: string }
        | { kind: "companion"; file: string }
        | { kind: "missing"; target?: string } => {
        const bases = candidateBases(pageDir, fromFile, spec);
        for (const base of bases) {
          for (const candidate of expandCandidatePaths(base)) {
            if (writtenBlockFiles.has(candidate))
              return { kind: "block", file: candidate };
            if (companionByPath.has(candidate))
              return { kind: "companion", file: candidate };
          }
        }
        return bases[0]
          ? { kind: "missing", target: bases[0] }
          : { kind: "missing" };
      };

      const stubModules = new Set<string>();
      const missingModules = new Map<
        string,
        { names: Set<string>; isDefault: boolean; namespace: boolean }
      >();
      const rewritesByFile = new Map<string, Map<string, string>>();
      const selectedCompanionKeys = new Set<string>();
      const selectedCompanions: { file: string; code: string }[] = [];
      const queue: { file: string; imports: ImportedSpecifier[] }[] =
        blockEntries.map(({ file, imports }) => ({ file, imports }));

      while (queue.length) {
        const item = queue.shift()!;
        for (const imp of item.imports) {
          const spec = imp.specifier;
          if (spec.startsWith("$")) {
            stubModules.add(spec);
            continue;
          }
          if (isBare(spec)) {
            if (!spec.startsWith("node:")) {
              const name = packageName(spec);
              ensurePkg(name);
              if (!located.get(name)) {
                const stub = missingModules.get(spec) ?? {
                  names: new Set<string>(),
                  isDefault: false,
                  namespace: false,
                };
                for (const n of imp.names) stub.names.add(n);
                stub.isDefault ||= imp.isDefault;
                stub.namespace ||= imp.namespace;
                missingModules.set(spec, stub);
              }
            }
            continue;
          }
          const resolved = resolvePageModule(item.file, spec);
          if (resolved.kind === "block") continue;
          if (resolved.kind === "companion") {
            if (!selectedCompanionKeys.has(resolved.file)) {
              selectedCompanionKeys.add(resolved.file);
              for (const comp of companionByPath.get(resolved.file)!) {
                const compFile = allocFile(
                  normalizeCompanionRel(comp.title, comp.lang),
                );
                companionFileSet.add(compFile);
                companionFiles.push(compFile);
                selectedCompanions.push({ file: compFile, code: comp.code });
                queue.push({
                  file: compFile,
                  imports: extractImports(compFile, comp.code),
                });
              }
            }
            continue;
          }
          if (spec.startsWith("~/") || spec.startsWith("@/")) {
            stubModules.add(spec);
          } else if (resolved.target) {
            const relTarget = path
              .relative(pageDir, resolved.target)
              .replaceAll("\\", "/");
            const stubSpec = `${READER_FILE}${relTarget}`;
            let map = rewritesByFile.get(item.file);
            if (!map) {
              map = new Map();
              rewritesByFile.set(item.file, map);
            }
            map.set(spec, stubSpec);
            stubModules.add(stubSpec);
          }
        }
      }

      const writePageFile = (file: string, code: string) => {
        mkdirSync(path.dirname(file), { recursive: true });
        const replacements = rewritesByFile.get(file);
        writeFileSync(
          file,
          replacements ? replaceSpecifiers(code, replacements) : code,
        );
      };

      for (const { block, file } of blockEntries) {
        writePageFile(file, block.code);
      }
      for (const { file, code } of selectedCompanions) {
        writePageFile(file, code);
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
      if (missingModules.size) {
        writeFileSync(
          path.join(pageDir, "unresolvable.d.ts"),
          [...missingModules]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([specifier, { names, isDefault, namespace }]) =>
              namespace || (!names.size && !isDefault)
                ? `declare module ${JSON.stringify(specifier)};`
                : `declare module ${JSON.stringify(specifier)} {\n${[...names]
                    .sort()
                    .map(
                      (n) =>
                        `  export const ${n}: any;\n  export type ${n}<A = any, B = any, C = any> = any;`,
                    )
                    .join("\n")}${
                    isDefault
                      ? `${names.size ? "\n" : ""}  const _default: any;\n  export default _default;`
                      : ""
                  }\n}`,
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
        ...(missingModules.size ? ["unresolvable.d.ts"] : []),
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
              allowImportingTsExtensions: true,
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
              allowImportingTsExtensions: true,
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
    const isCheckerFile = (file: string) =>
      file.startsWith(`${dir}${path.sep}`) &&
      !file.startsWith(`${modules}${path.sep}`) &&
      !companionFileSet.has(file);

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
                if (isCheckerFile(file)) checkerErrors.push(line);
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
              if (isCheckerFile(file))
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

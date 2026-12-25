import { execFile } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { parse as parseVue } from "vue/compiler-sfc";
import { parse as parseSvelte } from "svelte/compiler";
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
  type MissingModules,
  registerMissingModule,
  writeMissingModules,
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
  page: string;
  line: number;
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
        page,
        line: fence.line,
        lang:
          fence.lang === "tsx" || fence.title.endsWith(".tsx") ? "tsx" : "ts",
        title: fence.title,
        code: fence.code,
      });
    }
  }
  return { blocks, companions };
}

type ImportRef = {
  specifier: string;
  start: number;
  end: number;
  names: string[];
  isDefault: boolean;
  namespace: boolean;
};

function extractImports(file: string, code: string) {
  const imports: ImportRef[] = [];
  const scripts: { start: number; end: number; tsx: boolean }[] = [];
  if (file.endsWith(".vue")) {
    const { descriptor } = parseVue(code, { filename: file });
    for (const script of [descriptor.script, descriptor.scriptSetup]) {
      if (script)
        scripts.push({
          start: script.loc.start.offset,
          end: script.loc.end.offset,
          tsx: script.lang === "tsx",
        });
    }
  } else if (file.endsWith(".svelte")) {
    const { instance, module } = parseSvelte(code, {
      modern: true,
      loose: true,
    });
    for (const script of [instance, module]) {
      if (script)
        scripts.push({
          start:
            code.indexOf(">", script.attributes.at(-1)?.end ?? script.start) +
            1,
          end: code.lastIndexOf("</", script.end - 1),
          tsx: false,
        });
    }
  } else {
    scripts.push({ start: 0, end: code.length, tsx: file.endsWith(".tsx") });
  }

  for (const { start, end, tsx } of scripts) {
    const sf = ts.createSourceFile(
      file,
      code.slice(start, end),
      ts.ScriptTarget.Latest,
      false,
      tsx ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const add = (
      node: ts.StringLiteral,
      bindings?: ts.NamedImportBindings | ts.NamedExportBindings,
      isDefault = false,
    ) => {
      const names: string[] = [];
      let namespace = !bindings && !isDefault;
      if (bindings && "elements" in bindings) {
        for (const element of bindings.elements) {
          const name = element.propertyName ?? element.name;
          if (!ts.isIdentifier(name)) namespace = true;
          else if (name.text === "default") isDefault = true;
          else names.push(name.text);
        }
      } else if (bindings) namespace = true;
      imports.push({
        specifier: node.text,
        start: start + node.getStart(sf),
        end: start + node.end,
        names,
        isDefault,
        namespace,
      });
    };
    const visit = (node: ts.Node) => {
      if (
        ts.isImportDeclaration(node) &&
        ts.isStringLiteral(node.moduleSpecifier)
      ) {
        add(
          node.moduleSpecifier,
          node.importClause?.namedBindings,
          Boolean(node.importClause?.name),
        );
      } else if (
        ts.isExportDeclaration(node) &&
        node.moduleSpecifier &&
        ts.isStringLiteral(node.moduleSpecifier)
      ) {
        add(node.moduleSpecifier, node.exportClause);
      } else if (
        ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0])
      ) {
        add(node.arguments[0]);
      } else if (
        ts.isImportTypeNode(node) &&
        ts.isLiteralTypeNode(node.argument) &&
        ts.isStringLiteral(node.argument.literal)
      ) {
        add(node.argument.literal);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  for (const match of code.matchAll(/\bimport\s*\(\s*(["'])([^"']+)\1\s*\)/g)) {
    if (scripts.some((s) => match.index >= s.start && match.index < s.end))
      continue;
    const specifier = match[2]!;
    const start = match.index + match[0].indexOf(match[1]!);
    imports.push({
      specifier,
      start,
      end: start + specifier.length + 2,
      names: [],
      isDefault: false,
      namespace: true,
    });
  }
  return imports.sort((a, b) => b.start - a.start);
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
  if (spec.startsWith("$lib/"))
    return [path.join(pageDir, "src/lib", spec.slice(5))];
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
) {
  const started = Date.now();
  const dir = mkdtempSync(path.join(tmpdir(), "docs-frameworks-"));
  try {
    const workspace = workspacePackages();
    const closure = docsBuildClosure(workspace);
    const located = new Map<string, Location>();
    const ensurePkg = (name: string) => {
      if (!/^(?:@[\w.-]+\/)?[\w-][\w.-]*$/.test(name)) return undefined;
      if (!located.has(name))
        located.set(name, locatePackage(name, workspace, closure));
      return located.get(name);
    };
    for (const name of [
      "vue",
      "svelte",
      "@sveltejs/ts-content-mapper",
      "typescript",
      "@types/node",
      "markdown-it",
      "@types/markdown-it",
    ])
      ensurePkg(name);
    const missing: MissingModules = new Map();
    const results: FrameworkBlockResult[] = [];
    const checkerErrors = new Set<string>();
    const origins = new Map<string, FrameworkBlockResult | CompanionBlock>();
    const files: { vue: string[]; svelte: string[] } = { vue: [], svelte: [] };

    for (const [index, page] of pages.entries()) {
      const { blocks, companions } = extractTitledBlocks(page, read(page));
      if (!blocks.length) continue;
      const pageDir = path.join(dir, String(index));
      const sources = new Map<string, FrameworkBlockResult | CompanionBlock>();
      const allocate = (
        rel: string,
        block: FrameworkBlockResult | CompanionBlock,
      ) => {
        let file = path.join(pageDir, rel);
        for (let n = 1; sources.has(file); n++)
          file = path.join(pageDir, rel.replace(/(\.\w+)$/, `.__${n}$1`));
        if (!file.startsWith(pageDir + path.sep))
          throw new Error(`invalid block title: ${block.title}`);
        sources.set(file, block);
        return file;
      };
      const queue: string[] = [];
      for (const block of blocks) {
        const result: FrameworkBlockResult = { ...block, errors: [] };
        results.push(result);
        const file = allocate(
          normalizeFrameworkRel(block.title, block.lang),
          result,
        );
        files[block.lang].push(file);
        queue.push(file);
      }
      for (const comp of companions)
        allocate(normalizeCompanionRel(comp.title, comp.lang), comp);

      for (const file of queue) {
        if (origins.has(file)) continue;
        const block = sources.get(file)!;
        origins.set(file, block);
        let code = block.code;
        for (const imp of extractImports(file, code)) {
          const spec = imp.specifier;
          const local = !isBare(spec) || spec.startsWith("$");
          let replacement = spec;
          if (local) {
            const target = candidateBases(pageDir, file, spec)
              .flatMap(expandCandidatePaths)
              .find((f) => sources.has(f));
            if (target) {
              queue.push(target);
              const rel = path
                .relative(path.dirname(file), target)
                .replaceAll("\\", "/");
              replacement = rel.startsWith("../") ? rel : "./" + rel;
            } else {
              replacement = `${READER_FILE}${index}/${spec}`;
            }
          } else if (
            spec.startsWith("node:") ||
            ensurePkg(packageName(spec)) ||
            spec.startsWith("@assistant-ui/")
          )
            continue;

          if (!local || replacement.startsWith(READER_FILE))
            registerMissingModule(missing, replacement, imp);
          if (replacement !== spec)
            code =
              code.slice(0, imp.start) +
              JSON.stringify(replacement) +
              code.slice(imp.end);
        }
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, code);
      }
    }

    writeMissingModules(dir, missing);
    const paths: Record<string, string[]> = {};
    for (const [name, where] of located) {
      if (!where) continue;
      if (where !== "docs" && "src" in where) {
        const src = path.relative(dir, where.src);
        paths[name] = [src + "/index"];
        paths[name + "/*"] = [src + "/*"];
      } else {
        const link = path.join(dir, "node_modules", name);
        mkdirSync(path.dirname(link), { recursive: true });
        symlinkSync(
          where === "docs" ? path.join(DOCS, "node_modules", name) : where.link,
          link,
          "dir",
        );
      }
    }
    const report = (
      file: string,
      line: number,
      col: number,
      message: string,
    ) => {
      const block = origins.get(path.resolve(dir, file));
      if (!block) {
        checkerErrors.add(`${file}:${line}:${col} ${message}`);
        return;
      }
      const error = `${block.line + line - 1}:${col} ${message}`;
      if ("errors" in block) block.errors.push(error);
      else checkerErrors.add(`${block.page}:${error} (${block.title})`);
    };
    const run = async (lang: "vue" | "svelte") => {
      if (!files[lang].length) return;
      const vue = lang === "vue";
      const config = path.join(dir, `tsconfig.${lang}.json`);
      writeFileSync(
        config,
        JSON.stringify({
          ...(!vue && {
            contentMappers: [
              {
                package: "@sveltejs/ts-content-mapper",
                include: ["**/*.svelte"],
              },
            ],
          }),
          compilerOptions: {
            target: "ES2022",
            lib: ["dom", "dom.iterable", "esnext"],
            module: "esnext",
            moduleDetection: "force",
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
            "unresolvable.d.ts",
            ...files[lang].map((f) => path.relative(dir, f)),
          ],
        }),
      );
      // vue-tsc needs the TS 6 JavaScript API. The docs and Svelte use TS 7.
      const args = vue
        ? [
            "-e",
            'require("vue-tsc").run(require.resolve("@typescript/typescript6/lib/tsc"))',
            "vue-tsc",
            "--noEmit",
            "-p",
            config,
            "--pretty",
            "false",
          ]
        : [
            path.join(DOCS, "node_modules/svelte-check/bin/svelte-check"),
            "--workspace",
            dir,
            "--tsconfig",
            config,
            "--threshold",
            "error",
            "--output",
            "machine-verbose",
          ];
      const output = await new Promise<string>((resolve, reject) => {
        execFile(
          process.execPath,
          args,
          {
            cwd: vue ? DOCS : dir,
            encoding: "utf8",
            maxBuffer: 64 * 1024 * 1024,
            timeout: 120_000,
          },
          (error, stdout, stderr) => {
            if (error && error.code !== 1 && !(vue && error.code === 2))
              reject(error);
            else if (
              vue
                ? error && !/error TS\d+/.test(stdout)
                : !/^\d+ COMPLETED [1-9]\d* FILES /m.test(stdout)
            )
              reject(new Error(`${lang} checker failed: ${stderr}\n${stdout}`));
            else resolve(stdout);
          },
        );
      });
      for (const line of output.split("\n")) {
        if (vue) {
          const match = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/.exec(
            line,
          );
          if (match)
            report(
              path.resolve(DOCS, match[1]!),
              Number(match[2]),
              Number(match[3]),
              `${match[4]} ${match[5]}`,
            );
          else if (/error TS\d+/.test(line)) checkerErrors.add(line);
        } else {
          const payload = line.slice(line.indexOf(" ") + 1);
          if (!payload.startsWith("{")) continue;
          const diag = JSON.parse(payload) as {
            type: string;
            filename: string;
            start: { line: number; character: number };
            message: string;
            code?: number | string;
          };
          if (diag.type === "ERROR")
            report(
              diag.filename,
              diag.start.line + 1,
              diag.start.character + 1,
              (diag.code !== undefined ? `TS${diag.code} ` : "") + diag.message,
            );
        }
      }
    };
    const checks = await Promise.allSettled([run("vue"), run("svelte")]);
    for (const check of checks)
      if (check.status === "rejected") throw check.reason;
    return {
      results,
      checkerErrors: [...checkerErrors],
      ms: Date.now() - started,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

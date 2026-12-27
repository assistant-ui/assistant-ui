// Type-checks the TypeScript code blocks in the docs against the workspace's
// packages: built when CI builds them before the docs tests, as source when
// it doesn't. Blocks on one page build on each other, so a block may use
// any name an earlier block on the page imports or declares, unless both are
// titled as different files. A title is a file path: an import of `./x` or
// `@/x` reaches the block titled with that path. Imports of the reader's own
// files that no block shows type as `any`; so do packages the workspace
// doesn't install. A fence whose meta says `fragment` is skipped.
import { execFile } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ts } from "ts-morph";
import {
  API_REFERENCE_DIR,
  INTEGRATION_PACKAGES,
} from "../scripts/generated-docs/paths.mts";

export const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
export const DOCS = path.join(ROOT, "apps/docs");

export const docsSamplePages = () =>
  ["docs", "docs-sites", "elements", "examples", "ui-libs"]
    .flatMap((section) =>
      readdirSync(path.join(DOCS, "content", section), { recursive: true }).map(
        (file) =>
          `apps/docs/content/${section}/${String(file).replaceAll("\\", "/")}`,
      ),
    )
    .filter((file) => /\.mdx?$/.test(file))
    .sort();

export type TsBlock = {
  page: string;
  /** 1-based line of the block's first code line in the page */
  line: number;
  lang: "ts" | "tsx";
  title?: string;
  fragment: boolean;
  code: string;
};

export type TsBlockResult = TsBlock & {
  /** `line:col TSnnnn message`, lines relative to the page */
  errors: string[];
};

const FENCE = /^(\s*)(`{3,}|~{3,})\s*([\w-]*)(.*)$/;

export type FenceBlock = {
  line: number;
  lang: string;
  title?: string;
  fragment: boolean;
  code: string;
};

export function extractFences(source: string): FenceBlock[] {
  const lines = source.split("\n");
  const blocks: FenceBlock[] = [];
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
        trimmed.length >= fence!.length &&
        trimmed === fence![0]!.repeat(trimmed.length)
      )
        break;
      body.push(line.startsWith(indent!) ? line.slice(indent!.length) : line);
    }
    const title = /title="([^"]+)"/.exec(meta!)?.[1];
    blocks.push({
      line: i + 2,
      lang: lang!,
      ...(title ? { title } : {}),
      fragment: /(^|\s)fragment(\s|$)/.test(meta!),
      code: body.join("\n"),
    });
    i = j;
  }
  return blocks;
}

export function extractTsBlocks(page: string, source: string): TsBlock[] {
  const blocks: TsBlock[] = [];
  for (const fence of extractFences(source)) {
    const kind =
      fence.lang === "tsx"
        ? "tsx"
        : fence.lang === "ts" || fence.lang === "typescript"
          ? "ts"
          : undefined;
    if (kind) {
      blocks.push({
        page,
        line: fence.line,
        // a block titled `x.tsx` parses as TSX, as the reader's file would
        lang: fence.title?.endsWith(".tsx") ? "tsx" : kind,
        ...(fence.title ? { title: fence.title } : {}),
        fragment: fence.fragment,
        code: fence.code,
      });
    }
  }
  return blocks;
}

type Names = {
  /** syntax errors, which stop tsc before it checks types */
  syntax: string[];
  /** names the block declares at top level */
  declared: Set<string>;
  /** local name -> the import clause that binds only that name */
  imported: Map<string, { clause: string; specifier: string }>;
  /** names already exported under their own name */
  exported: Set<string>;
  /** every identifier the block mentions */
  used: Set<string>;
  /** module specifiers with the names imported from each */
  specifiers: {
    specifier: string;
    names: string[];
    isDefault: boolean;
    namespace: boolean;
  }[];
};

/** API references show signatures (`const useX: () => T;`, `function f(): T;`).
 *  Declaring them lets their types be checked; line numbers stay the same. */
function declareSignatures(block: TsBlock) {
  const sf = ts.createSourceFile(
    `b.${block.lang}`,
    block.code,
    ts.ScriptTarget.Latest,
    true,
    block.lang === "tsx" ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const at: number[] = [];
  let signatureOnly = sf.statements.length > 0;
  for (const statement of sf.statements) {
    const signature =
      (ts.isVariableStatement(statement) &&
        statement.declarationList.declarations.every(
          (d) => !d.initializer && d.type,
        )) ||
      (ts.isFunctionDeclaration(statement) && !statement.body);
    signatureOnly &&=
      signature ||
      ts.isInterfaceDeclaration(statement) ||
      ts.isTypeAliasDeclaration(statement) ||
      ts.isModuleDeclaration(statement);
    if (!signature) continue;
    const modifiers = ts.getModifiers(statement) ?? [];
    if (modifiers.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword))
      continue;
    // after `export`, if any
    const exported = modifiers.find(
      (m) => m.kind === ts.SyntaxKind.ExportKeyword,
    );
    at.push(exported ? exported.getEnd() + 1 : statement.getStart(sf));
  }
  let code = block.code;
  for (const position of at.reverse())
    code = `${code.slice(0, position)}declare ${code.slice(position)}`;
  return { ...block, code, signatureOnly };
}

function readNames(block: TsBlock): Names {
  const sf = ts.createSourceFile(
    `b.${block.lang}`,
    block.code,
    ts.ScriptTarget.Latest,
    true,
    block.lang === "tsx" ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const names: Names = {
    syntax: (
      (sf as unknown as { parseDiagnostics: ts.Diagnostic[] })
        .parseDiagnostics ?? []
    ).map((d) => {
      const { line, character } = sf.getLineAndCharacterOfPosition(
        d.start ?? 0,
      );
      return `${block.line + line}:${character + 1} TS${d.code} ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`;
    }),
    declared: new Set(),
    imported: new Map(),
    exported: new Set(),
    used: new Set(),
    specifiers: [],
  };
  const bound = (name: ts.BindingName): string[] =>
    ts.isIdentifier(name)
      ? [name.text]
      : name.elements.flatMap((element) =>
          ts.isOmittedExpression(element) ? [] : bound(element.name),
        );
  const isExported = (node: ts.Node) =>
    ts.canHaveModifiers(node) &&
    (ts.getModifiers(node) ?? []).some(
      (m) => m.kind === ts.SyntaxKind.ExportKeyword,
    ) &&
    !(ts.getModifiers(node) ?? []).some(
      (m) => m.kind === ts.SyntaxKind.DefaultKeyword,
    );
  for (const statement of sf.statements) {
    if (ts.isImportDeclaration(statement)) {
      const specifier = (statement.moduleSpecifier as ts.StringLiteral).text;
      const clause = statement.importClause;
      const typeOnly = clause?.isTypeOnly ? "type " : "";
      const imported: string[] = [];
      let isDefault = false;
      if (clause?.name) {
        names.imported.set(clause.name.text, {
          clause: `${typeOnly}${clause.name.text}`,
          specifier,
        });
        isDefault = true;
      }
      const bindings = clause?.namedBindings;
      const namespace = !!bindings && ts.isNamespaceImport(bindings);
      if (bindings && ts.isNamespaceImport(bindings))
        names.imported.set(bindings.name.text, {
          clause: `${typeOnly}* as ${bindings.name.text}`,
          specifier,
        });
      if (bindings && ts.isNamedImports(bindings))
        for (const element of bindings.elements) {
          const original = (element.propertyName ?? element.name).text;
          imported.push(original);
          names.imported.set(element.name.text, {
            clause: `{ ${typeOnly}${element.isTypeOnly ? "type " : ""}${
              original === element.name.text
                ? original
                : `${original} as ${element.name.text}`
            } }`,
            specifier,
          });
        }
      names.specifiers.push({
        specifier,
        names: imported,
        isDefault,
        namespace,
      });
      continue;
    }
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations)
        for (const name of bound(declaration.name)) {
          names.declared.add(name);
          if (isExported(statement)) names.exported.add(name);
        }
      continue;
    }
    if (
      (ts.isFunctionDeclaration(statement) ||
        ts.isClassDeclaration(statement) ||
        ts.isInterfaceDeclaration(statement) ||
        ts.isTypeAliasDeclaration(statement) ||
        ts.isEnumDeclaration(statement) ||
        (ts.isModuleDeclaration(statement) &&
          ts.isIdentifier(statement.name))) &&
      statement.name
    ) {
      const name = (statement.name as ts.Identifier).text;
      names.declared.add(name);
      if (isExported(statement)) names.exported.add(name);
      continue;
    }
    if (ts.isExportDeclaration(statement) && !statement.moduleSpecifier) {
      const clause = statement.exportClause;
      if (clause && ts.isNamedExports(clause))
        for (const element of clause.elements)
          names.exported.add(element.name.text);
    }
  }
  // a property name (`a.name`, `{ name: 1 }`, `<X name />`) isn't a use
  const isPropertyName = (node: ts.Identifier) => {
    const parent = node.parent;
    return (
      ((ts.isPropertyAccessExpression(parent) || ts.isQualifiedName(parent)) &&
        (ts.isPropertyAccessExpression(parent)
          ? parent.name === node
          : parent.right === node)) ||
      ((ts.isPropertyAssignment(parent) ||
        ts.isPropertySignature(parent) ||
        ts.isPropertyDeclaration(parent) ||
        ts.isMethodDeclaration(parent) ||
        ts.isMethodSignature(parent) ||
        ts.isJsxAttribute(parent)) &&
        parent.name === node)
    );
  };
  const visit = (node: ts.Node) => {
    if (ts.isIdentifier(node) && !isPropertyName(node))
      names.used.add(node.text);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return names;
}

export type MissingModules = Map<
  string,
  { names: Set<string>; isDefault: boolean; namespace: boolean }
>;

export function registerMissingModule(
  modules: MissingModules,
  name: string,
  imported: Names["specifiers"][number],
) {
  const stub = modules.get(name) ?? {
    names: new Set<string>(),
    isDefault: false,
    namespace: false,
  };
  for (const n of imported.names) stub.names.add(n);
  stub.isDefault ||= imported.isDefault;
  stub.namespace ||= imported.namespace;
  modules.set(name, stub);
}

export function writeMissingModules(
  dir: string,
  missingModules: MissingModules,
) {
  // a file without imports, so these declare modules rather than augment
  // them; each name is a value and a (generic) type, both `any`, and a
  // module imported whole is `any` throughout
  writeFileSync(
    path.join(dir, "unresolvable.d.ts"),
    [...missingModules]
      .map(([specifier, { names, isDefault, namespace }]) =>
        namespace
          ? `declare module ${JSON.stringify(specifier)};`
          : `declare module ${JSON.stringify(specifier)} {\n${[...names]
              .map(
                (n) =>
                  `  export const ${n}: any;\n  export type ${n}<A = any, B = any, C = any> = any;`,
              )
              .join("\n")}${
              isDefault
                ? "\n  const _default: any;\n  export default _default;"
                : ""
            }\n}`,
      )
      .join("\n"),
  );
}

export const isBare = (specifier: string) =>
  !specifier.startsWith(".") &&
  !specifier.startsWith("/") &&
  !specifier.startsWith("@/") &&
  !specifier.startsWith("~/");

export const packageName = (specifier: string) =>
  specifier.startsWith("@")
    ? specifier.split("/").slice(0, 2).join("/")
    : specifier.split("/")[0]!;

export function workspacePackages() {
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

/** Workspace packages CI builds before the docs tests: the docs site's
 *  workspace dependencies, transitively. */
export function docsBuildClosure(workspace: Map<string, string>) {
  const seen = new Set<string>();
  const queue = ["@assistant-ui/docs-site"];
  while (queue.length) {
    const name = queue.pop()!;
    if (seen.has(name) || !workspace.has(name)) continue;
    seen.add(name);
    const manifest = JSON.parse(
      readFileSync(path.join(workspace.get(name)!, "package.json"), "utf8"),
    );
    for (const field of ["dependencies", "devDependencies", "peerDependencies"])
      for (const [dep, version] of Object.entries(manifest[field] ?? {}))
        if (String(version).startsWith("workspace:")) queue.push(dep);
  }
  return seen;
}

export type Location = "docs" | { link: string } | { src: string } | undefined;

/** Finds an installed copy of a package: the docs site's; a workspace
 *  package, built if CI builds it before the docs tests and as source if not;
 *  or one a workspace member installs. */
export function locatePackage(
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

const slug = (page: string) =>
  page
    .replace(/^apps\/docs\/content\//, "")
    .replace(/\.mdx?$/, "")
    .replace(/[^\w/-]+/g, "_");

export const sanitizeTitle = (title: string) =>
  title
    .split("/")
    .filter((part) => part && part !== "." && part !== "..")
    .join("/");

/** The module name an import of a reader file no block shows turns into. */
export const READER_FILE = "reader-file:";

const EXTENSIONS = [".tsx", ".ts", "/index.tsx", "/index.ts", ""];

/** Names the reader supplies: their model, client and app code. One list
 *  for every page; a name here is defined on every page. */
export const READER_SUPPLIED = `
import type { LanguageModel } from "ai";
import type { FC } from "react";
import type {
  AssistantClient,
  AssistantRuntime,
  ToolCallMessagePartComponent,
} from "@assistant-ui/react";
import type { AssistantCloud } from "assistant-cloud";
declare global {
  /** the reader's model, e.g. openai("gpt-6-luna") */
  const model: LanguageModel;
  /** the client from useAui() */
  const aui: AssistantClient;
  /** the reader's AssistantCloud instance */
  const cloud: AssistantCloud;
  /** the runtime from a use…Runtime() hook */
  const runtime: AssistantRuntime;
  /** components \`npx assistant-ui add\` puts in the reader's project */
  const Thread: FC;
  const ThreadList: FC;
  const MarkdownText: FC;
  const ToolFallback: ToolCallMessagePartComponent;
  const Reasoning: FC<any>;
  const TooltipIconButton: FC<any>;
}
export {};
`;

// React names a block may use without importing them, as an editor would
// add the import.
const REACT_NAMES = new Set([
  "useState",
  "useEffect",
  "useMemo",
  "useCallback",
  "useRef",
  "useContext",
  "useReducer",
  "useLayoutEffect",
  "useId",
  "useSyncExternalStore",
  "useTransition",
  "createContext",
  "forwardRef",
  "memo",
  "Fragment",
  "FC",
  "ReactNode",
  "ComponentType",
  "PropsWithChildren",
  "ComponentProps",
  "ComponentPropsWithoutRef",
  "CSSProperties",
]);

function packageEntries(workspace: Map<string, string>) {
  const entries: { specifier: string; file: string; implicit: boolean }[] = [];
  for (const [name, dir] of workspace) {
    const manifest = JSON.parse(
      readFileSync(path.join(dir, "package.json"), "utf8"),
    );
    if (manifest.private) continue;
    for (const [subpath, target] of Object.entries(manifest.exports ?? {})) {
      const specifier = subpath === "." ? name : name + subpath.slice(1);
      const visit = (value: unknown, conditional: boolean) => {
        if (!value || typeof value !== "object") return;
        for (const [key, nested] of Object.entries(value)) {
          if (key === "types" && typeof nested === "string") {
            const types = path.resolve(dir, nested);
            const source = types
              .replace("/dist/", "/src/")
              .replace(/\.d\.([cm]?ts)$/, ".$1");
            const file = [types, source, source + "x"].find(existsSync);
            if (file)
              entries.push({
                specifier,
                file,
                implicit:
                  !conditional &&
                  (subpath === "." ||
                    INTEGRATION_PACKAGES.some(
                      (p) => p.packageName === specifier,
                    )),
              });
          } else {
            visit(nested, true);
          }
        }
      };
      visit(target, false);
    }
  }
  return entries;
}

const INTEGRATION_PAGES = new Map(
  INTEGRATION_PACKAGES.map((integration) => [
    path.join(API_REFERENCE_DIR, "integrations", `${integration.slug}.mdx`),
    integration,
  ]),
);

const originalSymbol = (checker: ts.TypeChecker, symbol: ts.Symbol) =>
  symbol.flags & ts.SymbolFlags.Alias
    ? checker.getAliasedSymbol(symbol)
    : symbol;

function sourceImports(checker: ts.TypeChecker, entry: ts.SourceFile) {
  const files = new Set([entry]);
  const imports = new Map<string, { source: ts.SourceFile; line: string }[]>();
  for (const source of files) {
    const record = (name: string, clause: string, target: ts.SourceFile) => {
      const bindings = imports.get(name) ?? [];
      bindings.push({
        source,
        line: `import type ${clause} from ${JSON.stringify(target.fileName)};`,
      });
      imports.set(name, bindings);
    };
    const module = checker.getSymbolAtLocation(source);
    for (const symbol of module ? checker.getExportsOfModule(module) : []) {
      const origin = originalSymbol(checker, symbol);
      if (origin.declarations?.some((d) => d.getSourceFile() === source))
        record(symbol.name, `{ ${symbol.name} }`, source);
    }
    const visit = (node: ts.Node) => {
      ts.forEachChild(node, visit);
      const specifier =
        ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
          ? node.moduleSpecifier
          : ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)
            ? node.argument.literal
            : undefined;
      if (!specifier || !ts.isStringLiteral(specifier)) return;
      const target = checker
        .getSymbolAtLocation(specifier)
        ?.declarations?.[0]?.getSourceFile();
      if (!target) return;
      if (specifier.text.startsWith(".")) files.add(target);
      if (ts.isImportTypeNode(node) && node.qualifier) {
        let name = node.qualifier;
        while (ts.isQualifiedName(name)) name = name.left;
        record(name.text, `{ ${name.text} }`, target);
      }
      if (!ts.isImportDeclaration(node)) return;
      const clause = node.importClause;
      if (clause?.name) record(clause.name.text, clause.name.text, target);
      const bindings = clause?.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings))
        record(bindings.name.text, `* as ${bindings.name.text}`, target);
      if (bindings && ts.isNamedImports(bindings))
        for (const binding of bindings.elements) {
          const name = binding.name.text;
          record(
            name,
            binding.propertyName
              ? `{ ${binding.propertyName.text} as ${name} }`
              : `{ ${name} }`,
            target,
          );
        }
    };
    visit(source);
  }
  return imports;
}

function packageExports(workspace: Map<string, string>) {
  const targets = packageEntries(workspace);
  const options = {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    types: [],
    skipLibCheck: true,
  };
  const program = ts.createProgram(
    targets.map((e) => e.file),
    options,
  );
  const checker = program.getTypeChecker();
  const resolve = (specifier: string, from: string) =>
    ts.resolveModuleName(specifier, from, options, ts.sys).resolvedModule
      ?.resolvedFileName;
  const entries = targets.flatMap((target) => {
    const source = program.getSourceFile(target.file);
    if (!source) return [];
    const module = checker.getSymbolAtLocation(source);
    if (!module) return [];
    const names = new Map(
      checker
        .getExportsOfModule(module)
        .map((symbol) => [symbol.name, originalSymbol(checker, symbol)]),
    );
    return [{ ...target, names, source }];
  });
  const implicitExports = new Map(
    entries.filter((e) => e.implicit).map((e) => [e.specifier, e.names]),
  );
  const unique = (candidates: typeof entries, name: string) => {
    const entry = candidates[0];
    if (!entry) return;
    const symbol = entry.names.get(name);
    if (
      symbol?.declarations?.length &&
      candidates.every((e) => e.names.get(name) === symbol)
    )
      return { entry, declarations: symbol.declarations };
    return undefined;
  };
  const graph = new Map<ts.SourceFile, ReturnType<typeof sourceImports>>();
  const signatureImports = (
    signature: NonNullable<Prepared["signature"]>,
    preferred: string[],
    file: string,
  ) => {
    const owners = signature.names.flatMap((name) => {
      const candidates = entries.filter(
        (e) =>
          e.names.has(name) &&
          (!signature.packageName || signature.packageName === e.specifier),
      );
      const specifier = preferred.find((pkg) =>
        candidates.some((e) => e.specifier === pkg),
      );
      const matching = specifier
        ? candidates.filter((e) => e.specifier === specifier)
        : candidates;
      const active = specifier && resolve(specifier, matching[0]!.file);
      const selected = matching.find((e) => e.file === active);
      const owner = unique(selected ? [selected] : matching, name);
      return owner ? [owner] : [];
    });
    if (!owners.length) return;
    return (name: string) => {
      const ownExports = owners
        .map(({ entry }) => entry)
        .filter((e) => e.names.has(name));
      const candidate = unique(
        ownExports.length
          ? ownExports
          : entries.filter((e) => e.names.has(name)),
        name,
      );
      if (candidate) {
        const { specifier } = candidate.entry;
        const target =
          resolve(specifier, file) === candidate.entry.file
            ? specifier
            : candidate.entry.file;
        return `import type { ${name} } from ${JSON.stringify(target)};`;
      }
      const bindings = new Set(
        owners.flatMap(({ entry, declarations }) => {
          const origins = new Set(declarations.map((d) => d.getSourceFile()));
          const sources = new Set([entry.source, ...origins]);
          const candidates = [...sources].flatMap((source) => {
            let imports = graph.get(source);
            if (!imports) {
              imports = sourceImports(checker, source);
              graph.set(source, imports);
            }
            return imports.get(name) ?? [];
          });
          const local = candidates.filter(({ source }) => origins.has(source));
          return (local.length ? local : candidates).map(({ line }) => line);
        }),
      );
      return bindings.size === 1 ? [...bindings][0] : undefined;
    };
  };
  return { implicitExports, signatureImports };
}

// The index reads only the workspace's manifests and built entry files, never
// the checked pages, so every check in a process shares one build of it.
let packages: ReturnType<typeof packageExports> | undefined;

const SECTION_PACKAGES: [RegExp, string][] = [
  [/\/react-native\//, "@assistant-ui/react-native"],
  [/\/vue\//, "@assistant-ui/vue"],
  [/\/solid\//, "@assistant-ui/solid"],
  [/\/svelte\//, "@assistant-ui/svelte"],
  [/\/ink\//, "@assistant-ui/react-ink"],
  [/\/api-reference\/generative-ui\//, "@assistant-ui/generative-ui/react"],
];

/** Pages whose blocks need compiler settings of their own. */
const PAGE_FAMILIES: {
  name: string;
  pages: RegExp;
  compilerOptions: { customConditions?: string[]; jsxImportSource?: string };
}[] = [
  // React Native pages resolve packages as Metro does
  {
    name: "native",
    pages: /\/react-native\/|\/examples\/expo\.mdx$/,
    compilerOptions: { customConditions: ["react-native"] },
  },
  {
    name: "solid",
    pages: /\/docs\/solid\//,
    compilerOptions: { jsxImportSource: "@solidjs/web" },
  },
  // Build plugins in the subproject guides introduce ambient types such as Babel.
  { name: "sites", pages: /\/docs-sites\//, compilerOptions: {} },
  // Svelte declares its runes as globals
  { name: "svelte", pages: /\/docs\/svelte\//, compilerOptions: {} },
];

const UNRESOLVED = /TS(2304|2552|2503|18004) [^']*'([^']+)'/;

type Prepared = {
  block: TsBlock;
  file: string;
  text: string;
  /** bare packages the page imports, in order */
  pagePackages: string[];
  signature?: { names: string[]; packageName?: string };
  /** the tsc program: pages that augment a module get their own */
  program: string;
};

export async function checkTsBlocks(
  pages: string[],
  /** reads a page; another revision's text for a before/after measure */
  read: (page: string) => string = (page) =>
    readFileSync(path.join(ROOT, page), "utf8"),
): Promise<{
  results: (TsBlockResult & { implicitImports: string[] })[];
  /** errors outside the blocks: a bug in this checker */
  checkerErrors: string[];
  /** packages no workspace member installs; their imports are `any` */
  unresolvable: string[];
  /** reader files no block shows; their imports are `any` */
  stubs: string[];
  ms: number;
}> {
  const started = Date.now();
  const dir = path.join(DOCS, "node_modules/.cache/docs-ts-blocks");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const workspace = workspacePackages();
  const closure = docsBuildClosure(workspace);
  const located = new Map<string, Location>();
  const unresolvable = new Set<string>();
  // specifiers of packages nobody installs -> the names imported from each
  const missingModules: MissingModules = new Map();
  const all: TsBlock[] = [];
  const prepared = new Map<string, Prepared>();
  const syntaxErrors = new Map<TsBlock, string[]>();
  // reader files no block shows, by their path from the page
  const readerFiles = new Set<string>();
  const toImport = (from: string, to: string) => {
    const rel = path
      .relative(path.dirname(from), to)
      .replace(/\.(tsx?|mts|cts)$/, "");
    return rel.startsWith(".") ? rel : `./${rel}`;
  };

  for (const page of pages) {
    const source = read(page);
    const reference =
      /\/api-reference(\/|\.mdx$)/.test(page) ||
      source.includes(
        "{/* AUTO-GENERATED PAGE by scripts/generate-api-reference.mts */}",
      );
    const blocks = extractTsBlocks(page, source);
    if (!blocks.length) continue;
    all.push(...blocks);
    const pageDir = path.join(dir, "pages", slug(page));
    const parsed = blocks
      .filter((b) => !b.fragment)
      .map((block) => {
        const declared = declareSignatures(block);
        return { block, declared, names: readNames(declared) };
      });
    for (const { block, names } of parsed)
      if (names.syntax.length) syntaxErrors.set(block, names.syntax);
    const valid = parsed.filter(({ names }) => !names.syntax.length);
    const checked = valid.map(({ block }) => block);
    const names = valid.map(({ names }) => names);
    const family = PAGE_FAMILIES.find(({ pages }) => pages.test(page));
    const jsxPackage = family?.compilerOptions.jsxImportSource;
    if (jsxPackage && !located.has(jsxPackage))
      located.set(jsxPackage, locatePackage(jsxPackage, workspace, closure));
    const isolated = valid.some(({ block }) =>
      /^\s*declare (module|global)\b/m.test(block.code),
    );
    const integration = INTEGRATION_PAGES.get(path.resolve(ROOT, page));
    const integrationPackage = integration?.packageName;
    if (integrationPackage) {
      const name = packageName(integrationPackage);
      if (!located.has(name))
        located.set(name, locatePackage(name, workspace, closure));
    }
    const pagePackages = [
      ...new Set([
        ...names.flatMap((n) =>
          n.specifiers
            .filter((s) => isBare(s.specifier))
            .map((s) => s.specifier),
        ),
        ...(integrationPackage && located.get(packageName(integrationPackage))
          ? [integrationPackage]
          : []),
      ]),
    ];
    const used = new Set<string>();
    const titles = new Map<string, string>(); // title without extension -> file
    const fileOf = checked.map((block, i) => {
      // a title names a file inside the page's folder, never above it
      let rel = block.title
        ? sanitizeTitle(block.title)
        : `__block${i}.${block.lang}`;
      if (!/\.(tsx?|mts|cts)$/.test(rel)) rel = `${rel}.__${i}.${block.lang}`;
      // the fence's language decides how it parses, whatever the title says
      if (block.lang === "tsx") rel = rel.replace(/\.(ts|mts|cts)$/, ".tsx");
      let file = path.join(pageDir, rel);
      if (used.has(file)) file = file.replace(/(\.\w+)$/, `.__${i}$1`);
      else if (block.title)
        titles.set(rel.replace(/\.(tsx?|mts|cts)$/, ""), file);
      used.add(file);
      return file;
    });
    // names each block exports for the blocks after it
    const exportsOf = checked.map(() => new Set<string>());
    // relative and `@/` specifiers -> the file each resolved to
    const resolvedOf = checked.map(() => new Map<string, string>());
    const bodies = checked.map((block, i) => {
      const own = names[i]!;
      const carried: string[] = [];
      const providers = new Map<
        string,
        { from: number; clause?: string; specifier?: string }
      >();
      for (let j = 0; j < i; j++) {
        const other = checked[j]!;
        if (block.title && other.title && block.title !== other.title) continue;
        for (const [name, { clause, specifier }] of names[j]!.imported)
          providers.set(name, { from: j, clause, specifier });
        for (const name of names[j]!.declared) providers.set(name, { from: j });
      }
      for (const [name, provider] of providers) {
        if (!own.used.has(name)) continue;
        if (own.declared.has(name) || own.imported.has(name)) continue;
        if (provider.clause) {
          // a reader file resolves from the block that imported it
          const target = resolvedOf[provider.from]!.get(provider.specifier!);
          const from = !target
            ? provider.specifier!
            : target.startsWith(READER_FILE)
              ? target
              : toImport(fileOf[i]!, target);
          carried.push(
            `import ${provider.clause} from ${JSON.stringify(from)};`,
          );
        } else {
          exportsOf[provider.from]!.add(name);
          carried.push(
            `import { ${name} } from ${JSON.stringify(toImport(fileOf[i]!, fileOf[provider.from]!))};`,
          );
        }
      }
      // point `./x` and `@/x` at the page block titled x, or at a stub
      let code = valid[i]!.declared.code;
      for (const imported of own.specifiers) {
        const { specifier } = imported;
        if (isBare(specifier)) {
          if (specifier.startsWith("node:")) continue;
          const name = packageName(specifier);
          if (!located.has(name))
            located.set(name, locatePackage(name, workspace, closure));
          if (!located.get(name)) {
            unresolvable.add(name);
            registerMissingModule(missingModules, specifier, imported);
          }
          continue;
        }
        const target =
          specifier.startsWith("@/") || specifier.startsWith("~/")
            ? path.join(pageDir, specifier.slice(2))
            : path.resolve(path.dirname(fileOf[i]!), specifier);
        const relTarget = path.relative(pageDir, target);
        const titled = EXTENSIONS.map((ext) =>
          titles.get((relTarget + ext).replace(/\.(tsx?|mts|cts)$/, "")),
        ).find(Boolean);
        // a reader file no block shows becomes a module of `any`s
        const resolved = titled ?? `${READER_FILE}${relTarget}`;
        if (!titled) {
          registerMissingModule(missingModules, resolved, imported);
          readerFiles.add(relTarget);
        }
        resolvedOf[i]!.set(specifier, resolved);
        code = code.replace(
          new RegExp(
            `(["'])${specifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\1`,
            "g",
          ),
          JSON.stringify(titled ? toImport(fileOf[i]!, titled) : resolved),
        );
      }
      return { code, carried };
    });
    checked.forEach((block, i) => {
      const exports = [...exportsOf[i]!].filter(
        (n) => !names[i]!.exported.has(n),
      );
      const text = [
        bodies[i]!.code,
        // imports and exports are hoisted, so appending them keeps the
        // block's line numbers
        ...bodies[i]!.carried,
        exports.length ? `export { ${exports.join(", ")} };` : "export {};",
      ].join("\n");
      const platform = block.title?.match(/\.native\.tsx?$/)
        ? "native"
        : family?.name;
      prepared.set(fileOf[i]!, {
        block,
        file: fileOf[i]!,
        text,
        pagePackages,
        ...((reference || integration) && valid[i]!.declared.signatureOnly
          ? {
              signature: {
                names: [...names[i]!.declared],
                ...(integrationPackage
                  ? { packageName: integrationPackage }
                  : {}),
              },
            }
          : {}),
        program: isolated
          ? `${platform ? `${platform}__` : ""}${slug(page).replace(/\//g, "__")}`
          : (platform ?? "main"),
      });
    });
  }

  // packages the docs site doesn't install: link the workspace's copy
  const modules = path.join(dir, "node_modules");
  const paths: Record<string, string[]> = {};
  for (const [name, where] of located) {
    if (!where || where === "docs") continue;
    if ("src" in where) {
      const src = path.relative(dir, where.src);
      paths[name] = [`${src}/index`];
      paths[`${name}/*`] = [`${src}/*`];
      continue;
    }
    const link = path.join(modules, name);
    mkdirSync(path.dirname(link), { recursive: true });
    symlinkSync(where.link, link, "dir");
  }
  writeFileSync(path.join(dir, "reader-supplied.d.ts"), READER_SUPPLIED);
  writeMissingModules(dir, missingModules);
  // Lexical brands are unique per installation, including different TypeScript peers.
  const lexical = ts.resolveModuleName(
    "lexical",
    fileURLToPath(import.meta.url),
    { moduleResolution: ts.ModuleResolutionKind.Bundler },
    ts.sys,
  ).resolvedModule;
  if (lexical) paths["lexical"] = [lexical.resolvedFileName];
  // one copy of React's types, or a package installed elsewhere brings its own
  for (const name of ["react", "react-dom"]) {
    const types = path.relative(
      dir,
      path.join(DOCS, "node_modules/@types", name),
    );
    paths[name] = [types];
    paths[`${name}/*`] = [`${types}/*`];
  }
  const programs = [...new Set([...prepared.values()].map((p) => p.program))];
  for (const program of programs)
    writeFileSync(
      path.join(dir, `tsconfig.${program}.json`),
      JSON.stringify({
        compilerOptions: {
          target: "ES2022",
          lib: ["dom", "dom.iterable", "esnext"],
          module: "esnext",
          moduleResolution: "bundler",
          jsx: "react-jsx",
          strict: true,
          skipLibCheck: true,
          noEmit: true,
          resolveJsonModule: true,
          allowImportingTsExtensions: true,
          types: ["node"],
          typeRoots: [path.join(DOCS, "node_modules/@types")],
          paths,
          ...PAGE_FAMILIES.find(
            ({ name }) => program === name || program.startsWith(`${name}__`),
          )?.compilerOptions,
        },
        files: [
          "reader-supplied.d.ts",
          "unresolvable.d.ts",
          ...[...prepared.values()]
            .filter((p) => p.program === program)
            .map((p) => path.relative(dir, p.file)),
        ],
      }),
    );

  // tsc exits 1 or 2 when it reports errors; anything else (no binary, a
  // crash, a config error) must fail the check rather than pass it empty
  const runTsc = (program: string) =>
    new Promise<string>((resolve, reject) => {
      execFile(
        process.execPath,
        [
          path.join(DOCS, "node_modules/typescript-7/bin/tsc"),
          "-p",
          `tsconfig.${program}.json`,
          "--pretty",
          "false",
        ],
        { cwd: dir, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 },
        (error, stdout, stderr) => {
          const code = (error as { code?: unknown } | null)?.code;
          if (error && !(code === 1 || code === 2))
            reject(new Error(`tsc ${program} failed: ${error.message}`));
          else if (error && !/error TS\d+/.test(stdout))
            reject(new Error(`tsc ${program} exited ${code}: ${stderr}`));
          else resolve(stdout);
        },
      );
    });

  const borrowedImportLines = new Map<string, Set<number>>();
  const tsc = async () => {
    for (const { file, text } of prepared.values()) {
      if (!file.startsWith(`${dir}${path.sep}`))
        throw new Error(`refusing to write outside ${dir}: ${file}`);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, text);
    }
    // tsc is multithreaded; a few at a time leave CPU for the other tests
    const outputs: string[] = [];
    const queue = [...programs];
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        for (let next = queue.shift(); next; next = queue.shift())
          outputs.push(await runTsc(next));
      }),
    );
    const output = outputs.join("\n");
    const errors = new Map<string, { line: number; text: string }[]>();
    const checkerErrors: string[] = [];
    let current: { text: string }[] | undefined;
    for (const line of output.split("\n")) {
      const match = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/.exec(line);
      if (match) {
        const file = path.resolve(dir, match[1]!);
        if (!prepared.has(file)) {
          current = undefined;
          // errors in package sources aren't the docs' concern; errors in
          // the checker's own files are a bug in the checker
          if (file.startsWith(dir)) checkerErrors.push(line);
          continue;
        }
        // a signature shown on its own, as API references do
        if (match[4] === "TS2391") {
          current = undefined;
          continue;
        }
        // a carried import repeats the error of the block it came from
        if (
          Number(match[2]) > prepared.get(file)!.block.code.split("\n").length
        ) {
          current = undefined;
          if (borrowedImportLines.get(file)?.has(Number(match[2])))
            checkerErrors.push(line);
          continue;
        }
        const list = errors.get(file) ?? [];
        list.push({
          line: Number(match[2]),
          text: `${match[3]} ${match[4]} ${match[5]}`,
        });
        errors.set(file, list);
        current = list;
      } else if (/error TS\d+/.test(line)) {
        // an error tied to no file (a config or a missing root file)
        current = undefined;
        checkerErrors.push(line);
      } else if (current && line.startsWith("  ")) {
        current[current.length - 1]!.text += `\n${line}`;
      }
    }
    return { errors, checkerErrors };
  };

  // Pass 1 finds names a block uses without importing them. A block may
  // leave out an import of a package's public export, as an editor adds it;
  // pass 2 adds those imports and reports what is still wrong.
  const first = await tsc();
  const implicit = new Map<string, string[]>();
  for (const [file, list] of first.errors) {
    const entry = prepared.get(file)!;
    const sectionPackage = SECTION_PACKAGES.find(([re]) =>
      re.test(entry.block.page),
    )?.[1];
    const order = [
      ...entry.pagePackages,
      ...(sectionPackage ? [sectionPackage] : []),
      "@assistant-ui/react",
      // the docs' default runtime
      "@assistant-ui/ai-sdk",
    ];
    const names = new Set(
      list.flatMap((e) => {
        const m = UNRESOLVED.exec(e.text);
        return m && !entry.signature?.names.includes(m[2]!) ? [m[2]!] : [];
      }),
    );
    if (!names.size) continue;
    const { implicitExports, signatureImports } = (packages ??=
      packageExports(workspace));
    const lines: string[] = [];
    const imported: string[] = [];
    const borrowedLines = new Set<number>();
    const lookup =
      entry.signature && signatureImports(entry.signature, order, file);
    for (const name of names) {
      const pinned = REACT_NAMES.has(name)
        ? "react"
        : name === "z"
          ? "zod"
          : undefined;
      const borrowed = pinned ? undefined : lookup?.(name);
      if (borrowed) {
        borrowedLines.add(entry.text.split("\n").length + lines.length + 1);
        lines.push(borrowed);
      } else {
        const from =
          pinned ??
          (!lookup && order.find((pkg) => implicitExports.get(pkg)?.has(name)));
        if (!from) continue;
        lines.push(`import { ${name} } from ${JSON.stringify(from)};`);
      }
      imported.push(name);
    }
    if (!lines.length) continue;
    if (borrowedLines.size) borrowedImportLines.set(file, borrowedLines);
    entry.text = `${entry.text}\n${lines.join("\n")}`;
    implicit.set(file, imported);
  }
  const second = implicit.size ? await tsc() : first;

  const byBlock = new Map<
    TsBlock,
    { errors: string[]; implicitImports: string[] }
  >();
  for (const [block, errors] of syntaxErrors)
    byBlock.set(block, { errors, implicitImports: [] });
  for (const [file, entry] of prepared) {
    byBlock.set(entry.block, {
      errors: (second.errors.get(file) ?? []).map(
        (e) => `${entry.block.line + e.line - 1}:${e.text}`,
      ),
      implicitImports: implicit.get(file) ?? [],
    });
  }
  return {
    results: all.map((block) => ({
      ...block,
      ...(byBlock.get(block) ?? { errors: [], implicitImports: [] }),
    })),
    checkerErrors: second.checkerErrors,
    unresolvable: [...unresolvable].sort(),
    stubs: [...readerFiles].sort(),
    ms: Date.now() - started,
  };
}

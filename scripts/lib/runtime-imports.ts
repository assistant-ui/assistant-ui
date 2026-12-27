import { readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { parseAst, type Vite } from "vitest/node";

export function collectRuntimeImports(
  file: string,
  content = readFileSync(file, "utf8"),
) {
  const ast = parseAst(
    content,
    {
      lang: file.endsWith(".js") ? "js" : file.endsWith(".tsx") ? "tsx" : "ts",
    },
    file,
  );
  const imports: { spec: string; names: string[] }[] = [];
  const nameOf = (name: Vite.ESTree.ModuleExportName) =>
    name.type === "Identifier" ? name.name : name.value;

  function visit(node: Vite.ESTree.Node) {
    if (node.type === "ImportDeclaration") {
      if (node.importKind === "type") return;
      const bindings = node.specifiers.filter(
        (s) => s.type !== "ImportSpecifier" || s.importKind !== "type",
      );
      imports.push({
        spec: node.source.value,
        names: bindings.flatMap((s) => {
          if (s.type === "ImportSpecifier") return [nameOf(s.imported)];
          return s.type === "ImportDefaultSpecifier" ? ["default"] : [];
        }),
      });
      return;
    }
    if (node.type === "ExportNamedDeclaration" && node.source) {
      if (node.exportKind === "type") return;
      const bindings = node.specifiers.filter((s) => s.exportKind !== "type");
      imports.push({
        spec: node.source.value,
        names: bindings.map((s) => nameOf(s.local)),
      });
      return;
    }
    if (node.type === "ExportAllDeclaration" && node.exportKind !== "type") {
      imports.push({ spec: node.source.value, names: [] });
    }
    if (
      node.type === "TSImportEqualsDeclaration" &&
      node.importKind !== "type" &&
      node.moduleReference.type === "TSExternalModuleReference"
    ) {
      imports.push({ spec: node.moduleReference.expression.value, names: [] });
    }
    if (
      node.type === "ImportExpression" ||
      (node.type === "CallExpression" &&
        node.callee.type === "Identifier" &&
        node.callee.name === "require")
    ) {
      const source =
        node.type === "ImportExpression" ? node.source : node.arguments[0];
      if (source?.type === "Literal" && typeof source.value === "string") {
        imports.push({ spec: source.value, names: [] });
      } else if (
        source?.type === "TemplateLiteral" &&
        source.expressions.length === 0
      ) {
        const value = source.quasis[0]?.value.cooked;
        if (value != null) imports.push({ spec: value, names: [] });
      }
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) {
        for (const item of child) {
          if (item?.type) visit(item);
        }
      } else if (child?.type) {
        visit(child);
      }
    }
  }

  visit(ast);
  return imports;
}

export const bridgeImportRule =
  "These bindings must work without a React peer. Only packages with a React peer may use the React compiler in aui-build.";

export function forbiddenBridgeImports(entry: string) {
  const pending = [entry];
  const visited = new Set<string>();
  const violations: string[] = [];
  while (pending.length > 0) {
    const file = pending.pop()!;
    if (visited.has(file)) continue;
    visited.add(file);

    for (const { spec } of collectRuntimeImports(file)) {
      if (
        spec === "react" ||
        spec.startsWith("react/") ||
        spec.includes("react-shim") ||
        spec.includes("compiler-runtime")
      ) {
        violations.push(`${relative(dirname(entry), file)} -> ${spec}`);
      } else if (spec.startsWith(".")) {
        pending.push(resolve(dirname(file), spec));
      }
    }
  }
  return violations;
}

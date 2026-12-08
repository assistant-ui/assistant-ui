// Turbopack matches each key as a glob against any part of a route's path
// under the project, such as `app/(catalog)/elements/(detail)/[slug]/page`.
// A `[` opens a character class there, so a dynamic segment is written `*`.

// The repo source tree is read at runtime through paths the file tracer cannot
// follow, so every route that reaches it has to name it.
const REPO_SOURCE_TRACE = ["./generated/.repo-source/**/*"];

const DIAGRAMMATIC_EXAMPLES = ["./components/diagrammatic/examples/**/*.tsx"];

export const OUTPUT_FILE_TRACING_INCLUDES: Record<string, string[]> = {
  "/(docs-sites)/*/docs/*": DIAGRAMMATIC_EXAMPLES,
  "/api/diagrammatic/examples/*": DIAGRAMMATIC_EXAMPLES,
  "/elements/(detail)/*": [
    "./components/demo/elements/*.tsx",
    "../../packages/ui/src/components/react/assistant-ui/elements/*.tsx",
  ],
  "/blocks/*": [
    "./app/(blocks)/blocks/demos/**/[!.]*",
    "./app/(blocks)/blocks/demos/**/.env.example",
  ],
  // The Examples tab is not here: a glob over templates/ or examples/ also
  // matches their node_modules, and the tracer follows those links into every
  // installed package, which ran the build out of memory.
  "/library/*/*": [
    "../../packages/ui/src/components/react/**/*.{ts,tsx}",
    "../../packages/ui/src/components/react-native/assistant-ui/elements/*.tsx",
    "../../packages/ui/src/{hooks,lib}/*.ts",
    "../registry/{app,templates}/**/*.{ts,tsx}",
    "../../packages/*/README.md",
    "./components/pages/docs/samples/*-primitive.tsx",
    "./components/pages/library/blocks/*.tsx",
    "./components/pages/library/demos/wired/*.tsx",
    "./components/pages/library/demos/elements/*.{ts,tsx}",
    "./components/pages/library/demos/primitives/*.tsx",
    "./content/docs/*/manual-installation.mdx",
  ],
  "/api/doc/chat": REPO_SOURCE_TRACE,
  "/api/xulux/chat": REPO_SOURCE_TRACE,
  "/api/xulux/demo-download": REPO_SOURCE_TRACE,
  "/api/xulux/learn/chat": REPO_SOURCE_TRACE,
  "/api/xulux/learn/download": REPO_SOURCE_TRACE,
  "/api/xulux/learn/source": REPO_SOURCE_TRACE,
};

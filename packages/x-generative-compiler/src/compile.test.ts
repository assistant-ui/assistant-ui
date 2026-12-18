import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import * as nodePath from "node:path";
import { describe, it, expect, vi } from "vitest";
import {
  compileGenerative,
  isGenerativeModule,
  isGenerativeSource,
  assertGenerativeDirectivePlacement,
  GenerativeCompileError,
} from "./compile";

const minimalSource = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  weather: {
    execute: async () => 1,
  },
});
`;

function createPackage(
  root: string,
  name: string,
  packageJson: Record<string, unknown> = {},
): string {
  const packageRoot = nodePath.join(root, "node_modules", ...name.split("/"));
  const distRoot = nodePath.join(packageRoot, "dist");
  mkdirSync(distRoot, { recursive: true });
  writeFileSync(nodePath.join(distRoot, "index.js"), "export {};\n");
  writeFileSync(
    nodePath.join(packageRoot, "package.json"),
    JSON.stringify(
      {
        name,
        version: "0.0.0",
        type: "module",
        exports: {
          ".": "./dist/index.js",
        },
        ...packageJson,
      },
      null,
      2,
    ),
  );
  return packageRoot;
}

function createCompatibilityFixture(range: string | null): string {
  const appRoot = mkdtempSync(
    nodePath.join(tmpdir(), "aui-generative-compiler-"),
  );
  const srcRoot = nodePath.join(appRoot, "src");
  mkdirSync(srcRoot, { recursive: true });
  const filename = nodePath.join(srcRoot, "toolkit.tsx");
  writeFileSync(filename, minimalSource);

  const reactRoot = createPackage(appRoot, "@assistant-ui/react", {
    dependencies: {
      "@assistant-ui/core": "0.0.0",
    },
  });
  createPackage(reactRoot, "@assistant-ui/core", {
    version: "0.2.10",
    ...(range
      ? {
          optionalDevDependencies: {
            "@assistant-ui/x-generative-compiler": range,
          },
        }
      : {}),
  });

  return filename;
}

/**
 * Writes a child module to disk next to a (not-yet-written) `toolkit.tsx` and
 * returns the parent's filename, so a parent compiled from a string can resolve
 * `./tools/child` relative to it. Used to exercise cross-file toolkit spreads.
 */
function createMergeFixture(childSource: string): string {
  const appRoot = mkdtempSync(nodePath.join(tmpdir(), "aui-generative-merge-"));
  const toolsRoot = nodePath.join(appRoot, "src", "tools");
  mkdirSync(toolsRoot, { recursive: true });
  writeFileSync(nodePath.join(toolsRoot, "weather.tsx"), childSource);
  return nodePath.join(appRoot, "src", "toolkit.tsx");
}

function createMultiMergeFixture(files: Record<string, string>): string {
  const appRoot = mkdtempSync(
    nodePath.join(tmpdir(), "aui-generative-merge-many-"),
  );
  const srcRoot = nodePath.join(appRoot, "src");
  for (const [relativePath, source] of Object.entries(files)) {
    const file = nodePath.join(srcRoot, relativePath);
    mkdirSync(nodePath.dirname(file), { recursive: true });
    writeFileSync(file, source);
  }
  return nodePath.join(srcRoot, "toolkit.tsx");
}

/**
 * Like {@link createMergeFixture}, but also writes a (JSONC) `tsconfig.json`
 * with a `@/*` path alias so alias resolution can be exercised. The child lives
 * at `src/tools/weather.tsx` and `@/*` maps to `./src/*`.
 */
function createAliasMergeFixture(childSource: string): string {
  const filename = createMergeFixture(childSource);
  const appRoot = nodePath.dirname(nodePath.dirname(filename));
  writeFileSync(
    nodePath.join(appRoot, "tsconfig.json"),
    `{
  // path aliases
  "compilerOptions": {
    "baseUrl": ".",
    "paths": { "@/*": ["./src/*"] },
  }
}`,
  );
  return filename;
}

const generativeChild = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  get_weather: {
    execute: async () => 1,
    render: () => null,
  },
});
`;

const nonGenerativeChild =
  "export default { get_weather: { execute: async () => 1 } };\n";

const aliasedToolkitSource = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import weatherTools from "@/tools/weather";
export default defineToolkit({
  ...weatherTools,
});`;

function writeAliasTarget(
  root: string,
  directory: string,
  childSource: string,
): void {
  const target = nodePath.join(root, directory);
  mkdirSync(target, { recursive: true });
  writeFileSync(nodePath.join(target, "weather.tsx"), childSource);
}

function writeAliasConfig(path: string, target: string, baseUrl = "."): void {
  writeFileSync(
    path,
    JSON.stringify({
      compilerOptions: {
        baseUrl,
        paths: { "@/tools/*": [target] },
      },
    }),
  );
}

const source = `"use generative";
import { z } from "zod";
import { db } from "@/db";
import { track } from "@/analytics";
import { Chart } from "@/ui/chart";
import { defineToolkit } from "@assistant-ui/react";

export default defineToolkit({
  weather: {
    description: "Show the weather.",
    parameters: z.object({ city: z.string() }),
    execute: async ({ city }) => db.weather.get(city),
    render: (props) => <Chart data={props} />,
  },
  toast: {
    description: "Show a toast.",
    parameters: z.object({ msg: z.string() }),
    execute: async ({ msg }) => {
      "use client";
      return track(msg);
    },
    render: (props) => <div>{props.msg}</div>,
  },
});
`;

const server = () => compileGenerative(source, { target: "server" }).code;
const client = () => compileGenerative(source, { target: "client" }).code;

describe("compileGenerative — core/compiler compatibility", () => {
  it("allows a compiler version that satisfies core's optionalDevDependencies range", () => {
    const filename = createCompatibilityFixture(">=0.0.0");

    expect(() =>
      compileGenerative(minimalSource, { target: "server", filename }),
    ).not.toThrow();
  });

  it("throws when core requires a different compiler range", () => {
    const filename = createCompatibilityFixture("<0.0.3");

    expect(() =>
      compileGenerative(minimalSource, { target: "server", filename }),
    ).toThrow(/requires @assistant-ui\/x-generative-compiler <0\.0\.3/);
  });

  it("skips the check for older core packages without compatibility metadata", () => {
    const filename = createCompatibilityFixture(null);

    expect(() =>
      compileGenerative(minimalSource, { target: "server", filename }),
    ).not.toThrow();
  });

  it("wraps malformed package metadata in a compile error", () => {
    const filename = createCompatibilityFixture(">=0.0.0");
    const packageJsonPath = nodePath.join(
      nodePath.dirname(filename),
      "..",
      "node_modules",
      "@assistant-ui",
      "react",
      "package.json",
    );
    writeFileSync(packageJsonPath, "{");

    expect(() =>
      compileGenerative(minimalSource, { target: "server", filename }),
    ).toThrow(GenerativeCompileError);
  });
});

describe("compileGenerative — server target", () => {
  const code = server();

  it("keeps the schema", () => {
    expect(code).toContain('import { z } from "zod"');
    expect(code).toContain("z.object");
    expect(code).toContain('description: "Show the weather."');
  });

  it("keeps a backend execute and guards it with server-only", () => {
    expect(code).toContain('import "server-only"');
    expect(code).toContain("db.weather.get");
    expect(code).toContain('import { db } from "@/db"');
  });

  it("writes the inferred type back onto each tool", () => {
    expect(code).toContain('type: "backend"'); // weather: execute, no "use client"
    expect(code).toContain('type: "frontend"'); // toast: execute + "use client"
  });

  it("does not mark server tools with backend defaults", () => {
    expect(code).not.toContain("unstable_backendDefault");
  });

  it("drops all render and its client imports", () => {
    expect(code).not.toContain("Chart");
    expect(code).not.toContain("<div");
    expect(code).not.toMatch(/render\s*:/);
  });

  it("drops a frontend execute and its client imports", () => {
    expect(code).not.toContain("track");
    expect(code).not.toContain("@/analytics");
  });

  it("strips the use generative directive and adds no use client", () => {
    expect(code).not.toContain("use generative");
    expect(code).not.toContain("use client");
  });
});

describe("compileGenerative — client target", () => {
  const code = client();

  it("marks the module use client and keeps render", () => {
    expect(code.trimStart().startsWith('"use client"')).toBe(true);
    expect(code).toContain("<Chart");
    expect(code).toContain("<div");
    expect(code).toContain('import { Chart } from "@/ui/chart"');
  });

  it("keeps the schema for parsing", () => {
    expect(code).toContain('import { z } from "zod"');
    expect(code).toContain("z.object");
  });

  it("keeps a frontend execute (and drops its `use client` marker)", () => {
    expect(code).toContain("track(msg)");
    expect(code).toContain("@/analytics");
    // exactly one "use client" — the module directive, not the execute body's
    expect(code.match(/use client/g)?.length).toBe(1);
  });

  it("writes the inferred type back onto each tool", () => {
    expect(code).toContain('type: "backend"'); // weather (schema-only on client)
    expect(code).toContain('type: "frontend"'); // toast
  });

  it("marks generated frontend tools with backend parameter defaults", () => {
    expect(code).toContain("unstable_backendDefault: {");
    expect(code).toContain("parameters: true");
  });

  it("marks generated human tools with backend parameter defaults", () => {
    const src = `"use generative";
import { defineToolkit, humanTool } from "@assistant-ui/react";
export default defineToolkit({
  ask: {
    parameters: { type: "object", properties: {} },
    execute: humanTool(),
    render: () => null,
  },
});
`;

    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).toContain('type: "human"');
    expect(code).toContain("unstable_backendDefault: {");
    expect(code).toContain("parameters: true");
  });

  it("drops a backend execute and its server-only imports", () => {
    expect(code).not.toContain("db.weather.get");
    expect(code).not.toContain("@/db");
    expect(code).not.toContain("server-only");
  });
});

describe("compileGenerative — generative UI library", () => {
  const generative = `"use generative";
import { z } from "zod";
import { Chart } from "@/ui/chart";
import { defineToolkit } from "@assistant-ui/react";
import {
  JSONGenerativeUI,
  defineGenerativeComponents,
} from "@assistant-ui/react-generative-ui";

const generative = new JSONGenerativeUI({
  library: defineGenerativeComponents({
    Chart: {
      description: "A chart.",
      properties: z.object({ data: z.array(z.number()) }),
      render: (props) => <Chart {...props} />,
    },
  }),
});

export default defineToolkit({
  present: generative.present(),
  prompt_user: generative.promptUser(),
});
`;

  it("keeps the schema and the JSONGenerativeUI instance on the server, drops render", () => {
    const code = compileGenerative(generative, { target: "server" }).code;
    expect(code).toContain("new JSONGenerativeUI");
    expect(code).toContain("generative.present()");
    expect(code).toContain("generative.promptUser()");
    expect(code).toContain("z.object");
    expect(code).toContain('description: "A chart."');
    // render and its client-only import are gone on the server
    expect(code).not.toMatch(/render\s*:/);
    expect(code).not.toContain("Chart }"); // the @/ui/chart import specifier
    expect(code).not.toContain("@/ui/chart");
    expect(code).not.toContain("<Chart");
    // the markers themselves are unwrapped and their import pruned
    expect(code).not.toContain("defineToolkit");
    expect(code).not.toContain("defineGenerativeComponents");
    // no backend execute anywhere → no server-only guard, no use client
    expect(code).not.toContain("server-only");
    expect(code).not.toContain("use client");
  });

  it("keeps render (and marks use client) on the client", () => {
    const code = compileGenerative(generative, { target: "client" }).code;
    expect(code.trimStart().startsWith('"use client"')).toBe(true);
    expect(code).toContain("<Chart");
    expect(code).toContain('import { Chart } from "@/ui/chart"');
    expect(code).toContain("new JSONGenerativeUI");
    expect(code).toContain("generative.present()");
    // the JSONGenerativeUI import survives on both builds
    expect(code).toContain("@assistant-ui/react-generative-ui");
    expect(code).not.toContain("defineGenerativeComponents");
  });

  it("allows an exported module-scope JSONGenerativeUI instance", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { JSONGenerativeUI } from "@assistant-ui/react-generative-ui";
export const ui = new JSONGenerativeUI({ library: {} });
export default defineToolkit({ present: ui.present() });`;

    expect(compileGenerative(src, { target: "server" }).code).toContain(
      "ui.present()",
    );
    expect(compileGenerative(src, { target: "client" }).code).toContain(
      "ui.present()",
    );
  });

  it("allows a JSONGenerativeUI imported from @assistant-ui/generative-ui/react", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { JSONGenerativeUI } from "@assistant-ui/generative-ui/react";
const ui = new JSONGenerativeUI({ library: {} });
export default defineToolkit({ present: ui.present() });`;

    expect(compileGenerative(src, { target: "server" }).code).toContain(
      "ui.present()",
    );
    expect(compileGenerative(src, { target: "client" }).code).toContain(
      "ui.present()",
    );
  });

  it("rejects an unknown method on a JSONGenerativeUI instance", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { JSONGenerativeUI } from "@assistant-ui/react-generative-ui";
const ui = new JSONGenerativeUI({ library: {} });
export default defineToolkit({ present: ui.notARealMethod() });`;
    expect(() => compileGenerative(src, { target: "server" })).toThrow(
      /inline object literal/,
    );
  });

  it("allows an aliased JSONGenerativeUI import", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { JSONGenerativeUI as GenUI } from "@assistant-ui/react-generative-ui";
const ui = new GenUI({ library: {} });
export default defineToolkit({ present: ui.present() });`;

    expect(compileGenerative(src, { target: "server" }).code).toContain(
      "ui.present()",
    );
    expect(compileGenerative(src, { target: "client" }).code).toContain(
      "ui.present()",
    );
  });

  it("does not trust a local class named JSONGenerativeUI", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
class JSONGenerativeUI {
  present() {
    return makeTool();
  }
}
const ui = new JSONGenerativeUI();
export default defineToolkit({ present: ui.present() });`;

    expect(() => compileGenerative(src, { target: "server" })).toThrow(
      /tool "present" cannot be `ui\.present\(\)`/,
    );
  });

  it("rejects a method call on an unknown (non-JSONGenerativeUI) object", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { other } from "@/other";
export default defineToolkit({ present: other.present() });`;
    expect(() => compileGenerative(src, { target: "server" })).toThrow(
      /inline object literal/,
    );
  });

  it("does not treat nested JSONGenerativeUI instances as module-scope instances", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { JSONGenerativeUI } from "@assistant-ui/react-generative-ui";
function create() {
  const ui = new JSONGenerativeUI({ library: {} });
  return ui;
}
export default defineToolkit({ present: ui.present() });`;
    expect(() => compileGenerative(src, { target: "server" })).toThrow(
      /inline object literal/,
    );
  });

  it("allows a generative tool alongside an inline tool", () => {
    const src = `"use generative";
import { z } from "zod";
import { db } from "@/db";
import { defineToolkit } from "@assistant-ui/react";
import { JSONGenerativeUI, defineGenerativeComponents } from "@assistant-ui/react-generative-ui";
const ui = new JSONGenerativeUI({ library: defineGenerativeComponents({ Box: { description: "b", properties: z.object({}), render: () => null } }) });
export default defineToolkit({
  present: ui.present(),
  weather: {
    description: "w",
    parameters: z.object({ city: z.string() }),
    execute: async ({ city }) => db.get(city),
    render: () => null,
  },
});`;
    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain("ui.present()");
    expect(server).toContain("db.get");
    expect(server).toContain('type: "backend"');
    expect(server).toContain("server-only");
    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain("ui.present()");
    expect(client).not.toContain("db.get");
    expect(client.trimStart().startsWith('"use client"')).toBe(true);
  });

  it("splits an unstable_interactableTool entry: client keeps render, server drops it", () => {
    const src = `"use generative";
import { z } from "zod";
import { Notepad } from "@/ui/notepad";
import { defineToolkit, unstable_interactableTool } from "@assistant-ui/react";
export default defineToolkit({
  notepad: unstable_interactableTool({
    description: "A notepad.",
    stateSchema: z.object({ content: z.string() }),
    render: (props) => <Notepad {...props} />,
  }),
});`;
    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain("unstable_interactableTool({");
    expect(server).toContain('description: "A notepad."');
    expect(server).toContain("z.object");
    expect(server).not.toMatch(/render\s*:/);
    expect(server).not.toContain("@/ui/notepad");
    expect(server).not.toContain("server-only");
    const client = compileGenerative(src, { target: "client" }).code;
    expect(client.trimStart().startsWith('"use client"')).toBe(true);
    expect(client).toContain("<Notepad");
    expect(client).toContain('import { Notepad } from "@/ui/notepad"');
  });

  it("rejects unstable_interactableTool not imported from an assistant-ui package", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { unstable_interactableTool } from "@/my-tools";
export default defineToolkit({ notepad: unstable_interactableTool({ render: () => null }) });`;
    expect(() => compileGenerative(src, { target: "server" })).toThrow(
      /inline object literal/,
    );
  });

  it("routes provider tool config", () => {
    const src = `"use generative";
import { defineToolkit, providerTool } from "@assistant-ui/react";
export default defineToolkit({
  web_search: {
    execute: providerTool({
      providerId: "openai.web_search_preview",
      args: { searchContextSize: "low" },
      providerOptions: { openai: { rankingOptions: { scoreThreshold: 0.5 } } },
    }),
  },
});`;

    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain('type: "provider"');
    expect(server).toContain("openai.web_search_preview");
    expect(server).toContain("searchContextSize");
    expect(server).toContain("providerOptions");
    expect(server).not.toContain("providerTool");

    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain('type: "provider"');
    expect(client).toContain("openai.web_search_preview");
    expect(client).toContain("providerOptions");
    expect(client).not.toContain("providerTool");
  });

  it("routes flat toolkit tools and preserves spread MCP config", () => {
    const src = `"use generative";
import { z } from "zod";
import { db } from "@/db";
import { defineMcpToolkit, defineToolkit } from "@assistant-ui/react";
const mcp = defineMcpToolkit({
  docs: { type: "http", url: "http://localhost:3001/mcp" },
});
export default defineToolkit({
  ...mcp,
  weather: {
    parameters: z.object({ city: z.string() }),
    execute: async ({ city }) => db.get(city),
    render: () => null,
  },
});`;

    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain("...mcp");
    expect(server).toContain("db.get");
    expect(server).not.toContain("render");

    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain("...mcp");
    expect(client).toContain("render");
    expect(client).not.toContain("db.get");
  });

  it("allows spreading a compiler-visible local toolkit", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { db } from "@/db";
const base = defineToolkit({
  get_weather: {
    execute: async () => db.getWeather(),
    render: () => null,
  },
});
export default defineToolkit({
  ...base,
  get_time: {
    execute: async () => db.getTime(),
    render: () => null,
  },
});`;

    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain("...base");
    expect(server).toContain("db.getWeather");
    expect(server).toContain("db.getTime");
    expect(server).not.toContain("render");

    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain("...base");
    expect(client).not.toContain("db.getWeather");
    expect(client).not.toContain("db.getTime");
    expect(client).toContain("render");
  });

  it("allows spreading an exported compiler-visible local toolkit", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { db } from "@/db";
export const base = defineToolkit({
  get_weather: {
    execute: async () => db.getWeather(),
    render: () => null,
  },
});
export default defineToolkit({
  ...base,
  get_time: {
    execute: async () => db.getTime(),
    render: () => null,
  },
});`;

    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain("...base");
    expect(server).toContain("db.getWeather");
    expect(server).toContain("db.getTime");
    expect(server).not.toContain("render");

    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain("...base");
    expect(client).not.toContain("db.getWeather");
    expect(client).not.toContain("db.getTime");
    expect(client).toContain("render");
  });

  it("allows spreading an exported MCP toolkit fragment", () => {
    const src = `"use generative";
import { defineMcpToolkit, defineToolkit } from "@assistant-ui/react";
export const mcp = defineMcpToolkit({
  docs: { type: "http", url: "http://localhost:3001/mcp" },
});
export default defineToolkit({
  ...mcp,
});`;

    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain("...mcp");
    expect(server).toContain("docs");
  });

  it("allows directly spreading an MCP toolkit fragment", () => {
    const src = `"use generative";
import { defineMcpToolkit, defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  ...defineMcpToolkit({
    docs: { type: "http", url: "http://localhost:3001/mcp" },
  }),
});`;

    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain("defineMcpToolkit");
    expect(server).toContain("docs");
  });

  it("rejects opaque toolkit spreads", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { backendTools } from "@/backend-tools";
export default defineToolkit({
  ...backendTools,
});`;

    expect(() => compileGenerative(src, { target: "client" })).toThrow(
      /compiler-visible toolkit spread/,
    );
  });

  it("does not treat exported opaque toolkit declarations as compiler-visible spreads", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export const base = makeToolkit();
export default defineToolkit({
  ...base,
});`;

    expect(() => compileGenerative(src, { target: "client" })).toThrow(
      /compiler-visible toolkit spread/,
    );
  });

  it("does not treat nested toolkit declarations as compiler-visible spreads", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
function createToolkit() {
  const base = defineToolkit({
    get_weather: {
      execute: async () => 1,
      render: () => null,
    },
  });
  return base;
}
export default defineToolkit({
  ...base,
});`;

    expect(() => compileGenerative(src, { target: "client" })).toThrow(
      /compiler-visible toolkit spread/,
    );
  });

  it("allows spreading the default import of a generative module", () => {
    const filename = createMergeFixture(generativeChild);
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import weatherTools from "./tools/weather";
export default defineToolkit({
  ...weatherTools,
});`;

    const server = compileGenerative(src, { target: "server", filename }).code;
    expect(server).toContain("...weatherTools");
    expect(server).toContain('from "./tools/weather"');

    const client = compileGenerative(src, { target: "client", filename }).code;
    expect(client).toContain("...weatherTools");
    expect(client).toContain('from "./tools/weather"');
  });

  it("allows unique tool names across more than two imported generative spreads", () => {
    const filename = createMultiMergeFixture({
      "tools/weather.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  get_weather: { execute: async () => 1, render: () => null },
});`,
      "tools/database.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  query_db: { execute: async () => 1, render: () => null },
});`,
      "tools/calendar.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  create_event: { execute: async () => 1, render: () => null },
});`,
      "tools/email.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  send_email: { execute: async () => 1, render: () => null },
});`,
    });
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import weatherTools from "./tools/weather";
import databaseTools from "./tools/database";
import calendarTools from "./tools/calendar";
import emailTools from "./tools/email";
export default defineToolkit({
  ...weatherTools,
  ...databaseTools,
  ...calendarTools,
  ...emailTools,
});`;

    const client = compileGenerative(src, { target: "client", filename }).code;
    expect(client).toContain("...weatherTools");
    expect(client).toContain("...databaseTools");
    expect(client).toContain("...calendarTools");
    expect(client).toContain("...emailTools");
  });

  it("warns about duplicate tool names across more than two imported generative spreads", () => {
    const filename = createMultiMergeFixture({
      "tools/weather.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  get_weather: { execute: async () => 1, render: () => null },
  search: { execute: async () => 1, render: () => null },
});`,
      "tools/database.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  query_db: { execute: async () => 1, render: () => null },
});`,
      "tools/calendar.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  search: { execute: async () => 1, render: () => null },
});`,
      "tools/email.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  send_email: { execute: async () => 1, render: () => null },
});`,
    });
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import weatherTools from "./tools/weather";
import databaseTools from "./tools/database";
import calendarTools from "./tools/calendar";
import emailTools from "./tools/email";
export default defineToolkit({
  ...weatherTools,
  ...databaseTools,
  ...calendarTools,
  ...emailTools,
});`;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const client = compileGenerative(src, {
        target: "client",
        filename,
      }).code;

      expect(client).toContain("...weatherTools");
      expect(client).toContain("...databaseTools");
      expect(client).toContain("...calendarTools");
      expect(client).toContain("...emailTools");
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("[assistant-ui/use-generative]"),
      );
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'Duplicate tool name "search": ...calendarTools overrides ...weatherTools. ' +
            "JavaScript object spread keeps the last definition.",
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("does not reuse imported toolkit names across compile calls", () => {
    const filename = createMultiMergeFixture({
      "tools/weather.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  get_weather: { execute: async () => 1, render: () => null },
});`,
      "tools/calendar.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  search: { execute: async () => 1, render: () => null },
});`,
    });
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import weatherTools from "./tools/weather";
import calendarTools from "./tools/calendar";
export default defineToolkit({
  ...weatherTools,
  ...calendarTools,
});`;

    compileGenerative(src, { target: "client", filename });
    writeFileSync(
      nodePath.join(nodePath.dirname(filename), "tools", "weather.tsx"),
      `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  search: { execute: async () => 1, render: () => null },
});`,
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      compileGenerative(src, { target: "client", filename });

      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'Duplicate tool name "search": ...calendarTools overrides ...weatherTools. ' +
            "JavaScript object spread keeps the last definition.",
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("warns about duplicate tool names between local toolkit spreads", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
const weatherTools = defineToolkit({
  get_weather: { execute: async () => 1, render: () => null },
  search: { execute: async () => 1, render: () => null },
});
const databaseTools = defineToolkit({
  query_db: { execute: async () => 1, render: () => null },
});
const calendarTools = defineToolkit({
  search: { execute: async () => 1, render: () => null },
});
const emailTools = defineToolkit({
  send_email: { execute: async () => 1, render: () => null },
});
export default defineToolkit({
  ...weatherTools,
  ...databaseTools,
  ...calendarTools,
  ...emailTools,
});`;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const client = compileGenerative(src, { target: "client" }).code;

      expect(client).toContain("...weatherTools");
      expect(client).toContain("...databaseTools");
      expect(client).toContain("...calendarTools");
      expect(client).toContain("...emailTools");
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          '[assistant-ui/use-generative] Duplicate tool name "search": ...calendarTools overrides ...weatherTools. ' +
            "JavaScript object spread keeps the last definition.",
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("warns once across server and client compiles", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
const weatherTools = defineToolkit({
  search: { execute: async () => 1, render: () => null },
});
const calendarTools = defineToolkit({
  search: { execute: async () => 1, render: () => null },
});
export default defineToolkit({
  ...weatherTools,
  ...calendarTools,
});`;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      compileGenerative(src, { target: "server" });
      compileGenerative(src, { target: "client" });

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'Duplicate tool name "search": ...calendarTools overrides ...weatherTools. ' +
            "JavaScript object spread keeps the last definition.",
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("warns about duplicate names through nested local toolkit spreads", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
const baseTools = defineToolkit({
  search: { execute: async () => 1, render: () => null },
});
const weatherTools = defineToolkit({
  ...baseTools,
  get_weather: { execute: async () => 1, render: () => null },
});
const calendarTools = defineToolkit({
  search: { execute: async () => 1, render: () => null },
});
export default defineToolkit({
  ...weatherTools,
  ...calendarTools,
});`;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      compileGenerative(src, { target: "client" });

      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'Duplicate tool name "search": ...calendarTools overrides ...weatherTools. ' +
            "JavaScript object spread keeps the last definition.",
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("does not warn again when spreading a fragment with an internal duplicate", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
const baseTools = defineToolkit({
  search: { execute: async () => 1, render: () => null },
  search: { execute: async () => 2, render: () => null },
});
export default defineToolkit({
  ...baseTools,
});`;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      compileGenerative(src, { target: "client" });

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'Duplicate tool name "search": inline property (line 5) overrides inline property (line 4). ' +
            "JavaScript object spread keeps the last definition.",
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("names both sources when an inline tool overrides a spread", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
const weatherTools = defineToolkit({
  search: { execute: async () => 1, render: () => null },
});
export default defineToolkit({
  ...weatherTools,
  search: { execute: async () => 2, render: () => null },
});`;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const client = compileGenerative(src, { target: "client" }).code;

      expect(client).toContain("...weatherTools");
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'Duplicate tool name "search": inline property (line 8) overrides ...weatherTools. ' +
            "JavaScript object spread keeps the last definition.",
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("warns about known collisions even when an opaque toolkit spread sits between them", () => {
    const filename = createMultiMergeFixture({
      "tools/weather.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  search: { execute: async () => 1, render: () => null },
});`,
      "tools/mystery.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
const tools = { lookup: { execute: async () => 1, render: () => null } };
export default defineToolkit(tools);`,
      "tools/calendar.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  search: { execute: async () => 1, render: () => null },
});`,
    });
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import weatherTools from "./tools/weather";
import mysteryTools from "./tools/mystery";
import calendarTools from "./tools/calendar";
export default defineToolkit({
  ...weatherTools,
  ...mysteryTools,
  ...calendarTools,
});`;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      compileGenerative(src, { target: "client", filename });

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'Duplicate tool name "search": ...calendarTools overrides ...weatherTools. ' +
            "JavaScript object spread keeps the last definition.",
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("keeps the pairwise message when an opaque toolkit spread follows the colliders", () => {
    const filename = createMultiMergeFixture({
      "tools/weather.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  search: { execute: async () => 1, render: () => null },
});`,
      "tools/calendar.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  search: { execute: async () => 1, render: () => null },
});`,
      "tools/mystery.tsx": `"use generative";
import { defineToolkit } from "@assistant-ui/react";
const tools = { lookup: { execute: async () => 1, render: () => null } };
export default defineToolkit(tools);`,
    });
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import weatherTools from "./tools/weather";
import calendarTools from "./tools/calendar";
import mysteryTools from "./tools/mystery";
export default defineToolkit({
  ...weatherTools,
  ...calendarTools,
  ...mysteryTools,
});`;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      compileGenerative(src, { target: "client", filename });

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'Duplicate tool name "search": ...calendarTools overrides ...weatherTools. ' +
            "JavaScript object spread keeps the last definition.",
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("names the final winner and every overridden source when three toolkits collide", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
const weatherTools = defineToolkit({
  search: { execute: async () => 1, render: () => null },
});
const databaseTools = defineToolkit({
  search: { execute: async () => 1, render: () => null },
});
const calendarTools = defineToolkit({
  search: { execute: async () => 1, render: () => null },
});
export default defineToolkit({
  ...weatherTools,
  ...databaseTools,
  ...calendarTools,
});`;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      compileGenerative(src, { target: "client" });

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'Duplicate tool name "search": ...calendarTools overrides ...weatherTools, ...databaseTools. ' +
            "JavaScript object spread keeps the last definition.",
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("labels a direct defineMcpToolkit spread as the winning source", () => {
    const src = `"use generative";
import { defineMcpToolkit, defineToolkit } from "@assistant-ui/react";
const weatherTools = defineToolkit({
  search: { execute: async () => 1, render: () => null },
});
export default defineToolkit({
  ...weatherTools,
  ...defineMcpToolkit({
    search: { execute: async () => 1, render: () => null },
  }),
});`;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      compileGenerative(src, { target: "client" });

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'Duplicate tool name "search": ...defineMcpToolkit(...) overrides ...weatherTools. ' +
            "JavaScript object spread keeps the last definition.",
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("rejects spreading the default import of a non-generative module", () => {
    const filename = createMergeFixture(
      `export default { get_weather: { execute: async () => 1 } };\n`,
    );
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import weatherTools from "./tools/weather";
export default defineToolkit({
  ...weatherTools,
});`;

    expect(() =>
      compileGenerative(src, { target: "client", filename }),
    ).toThrow(/compiler-visible toolkit spread/);
  });

  it("rejects spreading a named import even from a generative module", () => {
    const filename = createMergeFixture(generativeChild);
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { weatherTools } from "./tools/weather";
export default defineToolkit({
  ...weatherTools,
});`;

    expect(() =>
      compileGenerative(src, { target: "client", filename }),
    ).toThrow(/compiler-visible toolkit spread/);
  });

  it("rejects spreading the default of a namespace import with a specific callout", () => {
    const filename = createMergeFixture(generativeChild);
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import * as kit from "./tools/weather";
export default defineToolkit({
  ...kit.default,
});`;

    let message = "";
    try {
      compileGenerative(src, { target: "client", filename });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/namespace import/);
    expect(message).toMatch(/import kit from/);
    expect(message).not.toMatch(/compiler-visible toolkit spread/);
  });

  it("rejects spreading a whole namespace import with a specific callout", () => {
    const filename = createMergeFixture(generativeChild);
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import * as kit from "./tools/weather";
export default defineToolkit({
  ...kit,
});`;

    let message = "";
    try {
      compileGenerative(src, { target: "client", filename });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/namespace import/);
    expect(message).not.toMatch(/compiler-visible toolkit spread/);
  });

  it("rejects spreading a named member of a namespace import with a specific callout", () => {
    const filename = createMergeFixture(generativeChild);
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import * as kit from "./tools/weather";
export default defineToolkit({
  ...kit.get_weather,
});`;

    let message = "";
    try {
      compileGenerative(src, { target: "client", filename });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/namespace import/);
    expect(message).not.toMatch(/compiler-visible toolkit spread/);
  });

  it("still rejects a namespace-import spread of a non-generative module with the generic message", () => {
    const filename = createMergeFixture(
      `export default { get_weather: { execute: async () => 1 } };\n`,
    );
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import * as kit from "./tools/weather";
export default defineToolkit({
  ...kit.default,
});`;

    let message = "";
    try {
      compileGenerative(src, { target: "client", filename });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/compiler-visible toolkit spread/);
    expect(message).not.toMatch(/namespace import/);
  });

  it("resolves a tsconfig path alias when spreading a generative module", () => {
    const filename = createAliasMergeFixture(generativeChild);
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import weatherTools from "@/tools/weather";
export default defineToolkit({
  ...weatherTools,
});`;

    const client = compileGenerative(src, { target: "client", filename }).code;
    expect(client).toContain("...weatherTools");
    expect(client).toContain('from "@/tools/weather"');
  });

  it("refreshes cached path aliases after tsconfig changes", () => {
    const appRoot = mkdtempSync(
      nodePath.join(tmpdir(), "aui-generative-alias-refresh-"),
    );
    writeAliasTarget(appRoot, "generated", generativeChild);
    writeAliasTarget(appRoot, "fallbacks", nonGenerativeChild);
    const tsconfigPath = nodePath.join(appRoot, "tsconfig.json");
    writeAliasConfig(tsconfigPath, "./generated/*");
    const filename = nodePath.join(appRoot, "src", "toolkit.tsx");

    expect(() =>
      compileGenerative(aliasedToolkitSource, { target: "client", filename }),
    ).not.toThrow();

    writeAliasConfig(tsconfigPath, "./fallbacks/*");
    expect(() =>
      compileGenerative(aliasedToolkitSource, { target: "client", filename }),
    ).toThrow(/compiler-visible toolkit spread/);
  });

  it("refreshes cached aliases when a missing extended config is created", () => {
    const appRoot = mkdtempSync(
      nodePath.join(tmpdir(), "aui-generative-extends-refresh-"),
    );
    const packageRoot = nodePath.join(appRoot, "package");
    writeAliasTarget(appRoot, "generated", generativeChild);
    writeAliasTarget(packageRoot, "fallbacks", nonGenerativeChild);
    mkdirSync(nodePath.join(packageRoot, "src"), { recursive: true });
    writeAliasConfig(nodePath.join(appRoot, "tsconfig.json"), "./generated/*");
    writeFileSync(
      nodePath.join(packageRoot, "tsconfig.json"),
      JSON.stringify({ extends: "./tsconfig.paths.json" }),
    );
    const filename = nodePath.join(packageRoot, "src", "toolkit.tsx");

    expect(() =>
      compileGenerative(aliasedToolkitSource, { target: "client", filename }),
    ).not.toThrow();

    writeAliasConfig(
      nodePath.join(packageRoot, "tsconfig.paths.json"),
      "./fallbacks/*",
    );

    expect(() =>
      compileGenerative(aliasedToolkitSource, { target: "client", filename }),
    ).toThrow(/compiler-visible toolkit spread/);
  });

  it("refreshes cached alias misses when a tsconfig is created", () => {
    const appRoot = mkdtempSync(
      nodePath.join(tmpdir(), "aui-generative-config-create-"),
    );
    writeAliasTarget(appRoot, "generated", generativeChild);
    mkdirSync(nodePath.join(appRoot, "src"), { recursive: true });
    const filename = nodePath.join(appRoot, "src", "toolkit.tsx");

    expect(() =>
      compileGenerative(aliasedToolkitSource, { target: "client", filename }),
    ).toThrow(/compiler-visible toolkit spread/);

    writeAliasConfig(nodePath.join(appRoot, "tsconfig.json"), "./generated/*");

    expect(() =>
      compileGenerative(aliasedToolkitSource, { target: "client", filename }),
    ).not.toThrow();
  });

  it("retries unresolved package configs on the next compile", () => {
    const appRoot = mkdtempSync(
      nodePath.join(tmpdir(), "aui-generative-package-config-"),
    );
    writeAliasTarget(appRoot, "generated", generativeChild);
    mkdirSync(nodePath.join(appRoot, "src"), { recursive: true });
    writeFileSync(
      nodePath.join(appRoot, "tsconfig.json"),
      JSON.stringify({ extends: "config/base" }),
    );
    const filename = nodePath.join(appRoot, "src", "toolkit.tsx");

    expect(() =>
      compileGenerative(aliasedToolkitSource, { target: "client", filename }),
    ).toThrow(/compiler-visible toolkit spread/);

    const configPackage = nodePath.join(appRoot, "node_modules", "config");
    mkdirSync(configPackage, { recursive: true });
    writeAliasConfig(
      nodePath.join(configPackage, "base.json"),
      "./generated/*",
      nodePath.relative(configPackage, appRoot),
    );

    expect(() =>
      compileGenerative(aliasedToolkitSource, { target: "client", filename }),
    ).not.toThrow();
  });

  it("refreshes cached aliases when a tsconfig is deleted", () => {
    const appRoot = mkdtempSync(
      nodePath.join(tmpdir(), "aui-generative-config-delete-"),
    );
    writeAliasTarget(appRoot, "generated", generativeChild);
    mkdirSync(nodePath.join(appRoot, "src"), { recursive: true });
    const tsconfigPath = nodePath.join(appRoot, "tsconfig.json");
    writeAliasConfig(tsconfigPath, "./generated/*");
    const filename = nodePath.join(appRoot, "src", "toolkit.tsx");

    expect(() =>
      compileGenerative(aliasedToolkitSource, { target: "client", filename }),
    ).not.toThrow();

    rmSync(tsconfigPath);

    expect(() =>
      compileGenerative(aliasedToolkitSource, { target: "client", filename }),
    ).toThrow(/compiler-visible toolkit spread/);
  });

  it("refreshes cached aliases when an edit preserves size and mtime", () => {
    const appRoot = mkdtempSync(
      nodePath.join(tmpdir(), "aui-generative-same-mtime-"),
    );
    writeAliasTarget(appRoot, "generated", generativeChild);
    writeAliasTarget(appRoot, "fallbacks", nonGenerativeChild);
    const tsconfigPath = nodePath.join(appRoot, "tsconfig.json");
    const filename = nodePath.join(appRoot, "src", "toolkit.tsx");

    // Both writes are pinned to one timestamp, standing in for a filesystem
    // whose mtime granularity cannot separate them.
    const tick = 1700000000;
    writeAliasConfig(tsconfigPath, "./generated/*");
    utimesSync(tsconfigPath, tick, tick);

    expect(() =>
      compileGenerative(aliasedToolkitSource, { target: "client", filename }),
    ).not.toThrow();

    writeAliasConfig(tsconfigPath, "./fallbacks/*");
    utimesSync(tsconfigPath, tick, tick);

    expect(() =>
      compileGenerative(aliasedToolkitSource, { target: "client", filename }),
    ).toThrow(/compiler-visible toolkit spread/);
  });

  it("prefers the most specific tsconfig path alias", () => {
    const appRoot = mkdtempSync(
      nodePath.join(tmpdir(), "aui-generative-alias-spec-"),
    );
    mkdirSync(nodePath.join(appRoot, "src", "tools"), { recursive: true });
    mkdirSync(nodePath.join(appRoot, "generated"), { recursive: true });
    // The broader `@/*` alias would resolve here — a non-generative module.
    writeFileSync(
      nodePath.join(appRoot, "src", "tools", "weather.tsx"),
      `export default { get_weather: { execute: async () => 1 } };\n`,
    );
    // The more specific `@/tools/*` alias resolves to the generative module.
    writeFileSync(
      nodePath.join(appRoot, "generated", "weather.tsx"),
      generativeChild,
    );
    writeFileSync(
      nodePath.join(appRoot, "tsconfig.json"),
      `{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"],
      "@/tools/*": ["./generated/*"]
    }
  }
}`,
    );
    const filename = nodePath.join(appRoot, "src", "toolkit.tsx");
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import weatherTools from "@/tools/weather";
export default defineToolkit({
  ...weatherTools,
});`;

    // `@/tools/*` is more specific than `@/*`, so it wins and the spread is the
    // generative module (allowed) rather than the non-generative `@/*` target.
    const client = compileGenerative(src, { target: "client", filename }).code;
    expect(client).toContain("...weatherTools");
  });

  it("resolves a .js specifier to its .tsx source when spreading", () => {
    const filename = createMergeFixture(generativeChild);
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import weatherTools from "./tools/weather.js";
export default defineToolkit({
  ...weatherTools,
});`;

    const client = compileGenerative(src, { target: "client", filename }).code;
    expect(client).toContain("...weatherTools");
  });

  it("allows defineMcpToolkit as the default export", () => {
    const src = `"use generative";
import { defineMcpToolkit } from "@assistant-ui/react";
export default defineMcpToolkit({
  docs: { type: "http", url: "https://mcp.example.com/mcp" },
});`;

    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain("defineMcpToolkit");
    expect(server).toContain("docs");

    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain("defineMcpToolkit");
    expect(client).toContain("docs");
  });

  it("still allows a flat toolkit tool named tools", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { db } from "@/db";
export default defineToolkit({
  tools: {
    execute: async () => db.get(),
    render: () => null,
  },
});`;

    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain("db.get");
    expect(server).toContain('type: "backend"');

    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain("render");
    expect(client).not.toContain("db.get");
  });

  it("routes renderText like a lightweight tool renderer", () => {
    const src = `"use generative";
import { z } from "zod";
import { db } from "@/db";
import { formatResult } from "@/ui/format";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  search: {
    parameters: z.object({ query: z.string() }),
    execute: async ({ query }) => db.search(query),
    renderText: {
      running: ({ args }) => \`Searching \${args.query}...\`,
      complete: ({ args, result }) => formatResult(args.query, result),
    },
  },
});`;

    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain("db.search");
    expect(server).toContain('type: "backend"');
    expect(server).not.toContain("renderText");
    expect(server).not.toContain("@/ui/format");

    const client = compileGenerative(src, { target: "client" }).code;
    expect(client.trimStart().startsWith('"use client"')).toBe(true);
    expect(client).toContain("renderText");
    expect(client).toContain("formatResult");
    expect(client).toContain("@/ui/format");
    expect(client).not.toContain("db.search");
  });

  it("allows frontend tools to use renderText instead of render", () => {
    const src = `"use generative";
import { z } from "zod";
import { track } from "@/analytics";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  toast: {
    parameters: z.object({ msg: z.string() }),
    execute: async ({ msg }) => {
      "use client";
      return track(msg);
    },
    renderText: {
      running: "Showing toast...",
      complete: "Toast shown",
    },
  },
});`;

    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain("track(msg)");
    expect(client).toContain("renderText");
    expect(client).toContain('type: "frontend"');

    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).not.toContain("track");
    expect(server).not.toContain("renderText");
    expect(server).toContain('type: "frontend"');
  });

  it("infers `frontend` from execute: stubTool() and strips the executor", () => {
    const src = `"use generative";
import { z } from "zod";
import { defineToolkit, stubTool } from "@assistant-ui/react";
export default defineToolkit({
  add_task: {
    description: "Add a task.",
    parameters: z.object({ title: z.string() }),
    execute: stubTool(),
    renderText: {
      running: "Adding task",
      complete: "Task added",
    },
  },
});`;

    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain('type: "frontend"');
    expect(server).not.toContain("disabled");
    expect(server).not.toContain("stubTool");
    expect(server).not.toContain("execute");
    expect(server).not.toContain("renderText");

    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain('type: "frontend"');
    expect(client).not.toContain("disabled");
    expect(client).toContain("renderText");
    expect(client).toContain("unstable_backendDefault");
    expect(client).not.toContain("stubTool");
    expect(client).not.toContain("execute");
  });

  it("infers `backend` from execute: externalTool(), renders on the client, and omits from the server", () => {
    const src = `"use generative";
import { z } from "zod";
import { SearchResults } from "@/ui/search-results";
import { defineToolkit, externalTool } from "@assistant-ui/react";
export default defineToolkit({
  web_search: {
    description: "Search the web.",
    parameters: z.object({ query: z.string() }),
    execute: externalTool(),
    render: ({ args, result }) => <SearchResults query={args.query} results={result} />,
  },
});`;

    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).not.toContain("web_search");
    expect(server).not.toContain('type: "backend"');
    expect(server).not.toContain("server-only");
    expect(server).not.toContain("description");
    expect(server).not.toContain("parameters");
    expect(server).not.toContain("execute");
    expect(server).not.toContain("externalTool");
    expect(server).not.toContain("SearchResults");
    expect(server).not.toContain('from "zod"');

    const client = compileGenerative(src, { target: "client" }).code;
    expect(client.trimStart().startsWith('"use client"')).toBe(true);
    expect(client).toContain('type: "backend"');
    expect(client).toContain("render");
    expect(client).toContain("SearchResults");
    expect(client).not.toContain("description");
    expect(client).not.toContain("parameters");
    expect(client).not.toContain("execute");
    expect(client).not.toContain("externalTool");
    expect(client).not.toContain('from "zod"');
  });

  it("requires a renderer for external tools", () => {
    expect(() =>
      compileGenerative(
        `"use generative";\nimport { defineToolkit, externalTool } from "@assistant-ui/react";\nexport default defineToolkit({ search: { execute: externalTool() } });`,
        { target: "client" },
      ),
    ).toThrow(/external tool "search" must declare a `render` or `renderText`/);
  });

  it("falls back to an unnamed external tool diagnostic for computed keys", () => {
    expect(() =>
      compileGenerative(
        `"use generative";\nimport { defineToolkit, externalTool } from "@assistant-ui/react";\nconst search = "search";\nexport default defineToolkit({ [search]: { execute: externalTool() } });`,
        { target: "client" },
      ),
    ).toThrow(/an external tool must declare a `render` or `renderText`/);
  });
});

describe("compileGenerative — local dead-code elimination", () => {
  const withHelpers = `"use generative";
import { z } from "zod";
import { cn } from "@/lib/utils";
import { db } from "@/db";

const Badge = ({ label }) => <span className={cn("badge")}>{label}</span>;
import { defineToolkit } from "@assistant-ui/react";

export default defineToolkit({
  weather: {
    description: "weather",
    parameters: z.object({ city: z.string() }),
    execute: async ({ city }) => db.weather.get(city),
    render: (props) => <Badge label={props.city} />,
  },
});
`;

  it("strips a local helper component (and its imports) from the server", () => {
    const code = compileGenerative(withHelpers, { target: "server" }).code;
    expect(code).not.toContain("Badge");
    expect(code).not.toContain("@/lib/utils");
    expect(code).not.toContain("className");
    expect(code).toContain("db.weather.get");
    expect(code).toContain('import "server-only"');
  });

  it("keeps the local helper on the client", () => {
    const code = compileGenerative(withHelpers, { target: "client" }).code;
    expect(code).toContain("Badge");
    expect(code).toContain("@/lib/utils");
    expect(code).not.toContain("@/db");
  });

  it("prunes an unused destructured server binding from the client", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { db } from "@/db";
const { getWeather } = db;
export default defineToolkit({
  weather: {
    execute: async ({ city }) => getWeather(city),
    render: () => null,
  },
});`;
    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).not.toContain("getWeather");
    expect(client).not.toContain("@/db");
    expect(compileGenerative(src, { target: "server" }).code).toContain(
      "getWeather",
    );
  });

  it.each([
    [
      "a call",
      'const db = createDb("postgres://u:SECRET@h/db");',
      "db.query()",
    ],
    [
      "a constructor",
      'const db = new PrismaClient({ url: "SECRET" });',
      "db.query()",
    ],
    ["an awaited call", 'const db = await connect("SECRET");', "db.query()"],
    ["a destructured call", 'const { query } = createDb("SECRET");', "query()"],
    [
      "a class with a static block",
      'class Db { static { open("SECRET"); } static query() {} }',
      "Db.query()",
    ],
  ])(
    "prunes a server binding initialised by %s from the client",
    (_label, declaration, use) => {
      const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { createDb, PrismaClient, connect, open } from "@/server/db";
${declaration}
const helper = () => ${use};
export default defineToolkit({
  weather: {
    execute: async () => helper(),
    render: () => null,
  },
});`;
      const client = compileGenerative(src, { target: "client" }).code;
      expect(client).not.toContain("SECRET");
      expect(client).not.toContain("@/server/db");
      expect(client).not.toContain("helper");
      const server = compileGenerative(src, { target: "server" }).code;
      expect(server).toContain("SECRET");
      expect(server).toContain("@/server/db");
    },
  );

  it.each([
    [
      "an object pattern with an unused name",
      'const { query, close } = createDb("SECRET");',
      "query()",
    ],
    [
      "an array pattern with holes and an unused name",
      'const [, query, close] = createDb("SECRET");',
      "query()",
    ],
    [
      "nested patterns with defaults and rest",
      'const { pool: { query = fallback("SECRET"), ...poolRest }, list: [first = 1, ...others] = [], ...rest } = createDb("SECRET");',
      "query()",
    ],
    [
      "a pattern in a multi-declarator statement",
      'const { query, close } = createDb("SECRET"), other = connect("SECRET");',
      "query() + other.ping()",
    ],
  ])(
    "prunes a destructured server binding with %s from the client",
    (_label, declaration, use) => {
      const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { createDb, connect, fallback } from "@/server/db";
${declaration}
export default defineToolkit({
  weather: {
    execute: async () => ${use},
    render: () => null,
  },
});`;
      const client = compileGenerative(src, { target: "client" }).code;
      expect(client).not.toContain("SECRET");
      expect(client).not.toContain("@/server/db");
      const server = compileGenerative(src, { target: "server" }).code;
      expect(server).toContain("SECRET");
      expect(server).toContain("@/server/db");
    },
  );

  it("keeps a destructured binding when one of its names is used on the client", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { createStore } from "@/store";
const { query, label, close } = createStore("KEY");
export default defineToolkit({
  weather: {
    execute: async () => query(),
    render: () => label,
  },
});`;
    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain('createStore("KEY")');
    expect(client).toContain("@/store");
  });

  it("keeps an unused destructured call the source never referenced", () => {
    const src = minimalSource.replace(
      "export default",
      'const { a, b } = register("x");\nexport default',
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).toContain('register("x")');
  });

  it("keeps a call-initialised binding the render still uses", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { createStore } from "@/store";
const store = createStore();
export default defineToolkit({
  weather: {
    execute: async () => 1,
    render: () => store.get(),
  },
});`;
    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain("createStore()");
    expect(client).toContain("@/store");
  });

  it("keeps an unused call-initialised binding the source never referenced", () => {
    const src = minimalSource.replace(
      "export default",
      "const registered = register();\nexport default",
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).toContain("register()");
  });

  it("keeps an unused class with a static block", () => {
    const src = minimalSource.replace(
      "export default",
      "class Registry { static { register(); } }\nexport default",
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).toContain("class Registry");
    expect(code).toContain("register()");
  });

  it("keeps an unused class with a static initializer", () => {
    const src = minimalSource.replace(
      "export default",
      "class Registry { static x = track(); }\nexport default",
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).toContain("class Registry");
    expect(code).toContain("track()");
  });

  it("keeps an unused class expression with a static block", () => {
    const src = minimalSource.replace(
      "export default",
      "const C = class { static { register(); } };\nexport default",
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).toContain("const C = class");
    expect(code).toContain("register()");
  });

  it("keeps an unused class with an evaluated superclass", () => {
    const src = minimalSource.replace(
      "export default",
      "class Registry extends make() {}\nexport default",
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).toContain("class Registry extends make()");
  });

  it("keeps an unused class with a computed member key", () => {
    const src = minimalSource.replace(
      "export default",
      "class Registry { [key()]() {} }\nexport default",
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).toContain("class Registry");
    expect(code).toContain("key()");
  });

  it("keeps an unused class whose static JSX initializer calls code", () => {
    const src = minimalSource.replace(
      "export default",
      "class Registry { static node = <Widget value={register()} />; }\nexport default",
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).toContain("class Registry");
    expect(code).toContain("register()");
  });

  it("keeps an unused JSX initializer that calls code", () => {
    const src = minimalSource.replace(
      "export default",
      "const node = <Widget>{track()}</Widget>;\nexport default",
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).toContain("track()");
  });

  it("keeps an unused JSX initializer that spreads props", () => {
    const src = minimalSource.replace(
      "export default",
      "const node = <Widget {...props} />;\nexport default",
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).toContain("Widget");
  });

  it("keeps an unused JSX initializer that spreads children", () => {
    const src = minimalSource.replace(
      "export default",
      "const node = <Widget>{...items}</Widget>;\nexport default",
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).toContain("Widget");
  });

  it("prunes an unused JSX initializer without calls", () => {
    const src = minimalSource.replace(
      "export default",
      "const node = <Widget value={label}>{title}</Widget>;\nexport default",
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).not.toContain("Widget");
  });

  it("prunes an unused class with only methods and literal static fields", () => {
    const src = minimalSource.replace(
      "export default",
      'class Registry { method() {} static label = "x"; }\nexport default',
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).not.toContain("class Registry");
  });
});

describe("compileGenerative — server-only code stays out of the client", () => {
  it.each([
    ["backend", "async ({ id }) => findInvoice(id)"],
    ["human", "humanTool()"],
  ])(
    "drops the result callbacks of a %s tool and what only they use",
    (type, execute) => {
      const src = `"use generative";
import { z } from "zod";
import { defineToolkit, humanTool } from "@assistant-ui/react";
import { findInvoice } from "@/server/db";
import { readPdf } from "@/server/storage";
import { audit } from "@/server/audit";
const bucket = "SECRET";
export default defineToolkit({
  get_invoice: {
    parameters: z.object({ id: z.string() }),
    execute: ${execute},
    toModelOutput: async ({ output }) => [
      { type: "file", data: await readPdf(bucket, output.key), mediaType: "application/pdf" },
    ],
    experimental_onSchemaValidationError(args) {
      return audit(args);
    },
    render: () => null,
  },
});`;
      const client = compileGenerative(src, { target: "client" }).code;
      expect(client).toContain(`type: "${type}"`);
      expect(client).toContain("z.object");
      expect(client).not.toContain("toModelOutput");
      expect(client).not.toContain("experimental_onSchemaValidationError");
      expect(client).not.toContain("@/server/");
      expect(client).not.toContain("SECRET");

      const server = compileGenerative(src, { target: "server" }).code;
      expect(server).toContain("readPdf(bucket, output.key)");
      expect(server).toContain("audit(args)");
      expect(server).toContain("SECRET");
    },
  );

  it.each([
    [
      "a frontend",
      'async () => {\n      "use client";\n      return 1;\n    }',
    ],
    ["a stub", "stubTool()"],
  ])("keeps the result callbacks of %s tool", (_label, execute) => {
    const src = `"use generative";
import { z } from "zod";
import { defineToolkit, stubTool } from "@assistant-ui/react";
import { toParts } from "@/lib/parts";
import { recover } from "@/lib/recover";
export default defineToolkit({
  snapshot: {
    parameters: z.object({ id: z.string() }),
    execute: ${execute},
    toModelOutput: ({ output }) => toParts(output),
    experimental_onSchemaValidationError: (args) => recover(args),
    render: () => null,
  },
});`;
    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain("toParts(output)");
    expect(client).toContain("recover(args)");
    expect(client).toContain("@/lib/parts");
    expect(client).toContain("@/lib/recover");
  });

  it.each([
    [
      "a type alias",
      "type Order = Awaited<ReturnType<typeof loadOrder>>;",
      "null",
    ],
    ["a type alias of a member", "type Find = typeof db.find;", "null"],
    [
      "a type alias of the import",
      "type Db = ReturnType<typeof createDb>;",
      "null",
    ],
    [
      "an `as` target",
      "",
      "(result as Awaited<ReturnType<typeof loadOrder>>).id",
    ],
    [
      "a `satisfies` target",
      "",
      "(result satisfies Awaited<ReturnType<typeof loadOrder>>)",
    ],
    [
      "a type argument",
      "",
      "useMemo<Awaited<ReturnType<typeof loadOrder>>>(() => result, [])",
    ],
    ["an interface member", "interface Repo { find: typeof db.find }", "null"],
    [
      "an overload signature",
      "async function loadOrder(id: number): Promise<unknown>;",
      "null",
    ],
  ])(
    "prunes a server binding that only %s still names",
    (_label, declaration, render) => {
      const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { useMemo } from "react";
import { createDb } from "@/server/db";
const db = createDb("SECRET");
${declaration}
async function loadOrder(id: unknown) {
  return db.find(id);
}
export default defineToolkit({
  order: {
    execute: async ({ id }) => loadOrder(id),
    render: ({ result }) => ${render},
  },
});`;
      const client = compileGenerative(src, { target: "client" }).code;
      expect(client).not.toContain("SECRET");
      expect(client).not.toContain("@/server/db");
      expect(client).not.toContain("db.find(id)");
      const server = compileGenerative(src, { target: "server" }).code;
      expect(server).toContain("SECRET");
      expect(server).toContain("db.find(id)");
    },
  );

  it("keeps a helper the render calls when a type names it too", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { format } from "@/format";
function label(id: string) {
  return format(id);
}
type Label = ReturnType<typeof label>;
export default defineToolkit({
  order: {
    execute: async ({ id }) => label(id),
    render: ({ result }) => label(result as Label),
  },
});`;
    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain("format(id)");
    expect(client).toContain("@/format");
  });

  it.each([
    [
      "a recursive function",
      "async function list(cursor) { const page = await crm.get(cursor); return page.next ? [...page.items, ...(await list(page.next))] : page.items; }",
      "list()",
    ],
    [
      "a recursive arrow function",
      "const walk = (node) => crm.get(node).children.map(walk);",
      'walk("root")',
    ],
    [
      "mutually recursive functions",
      "function even(n) { return n === 0 ? crm.get(n) : odd(n - 1); }\nfunction odd(n) { return n === 0 ? crm.get(n) : even(n - 1); }",
      "even(2)",
    ],
    [
      "a class that names itself",
      "class Repo { static get() { return new Repo(); } find() { return crm.get(); } }",
      "Repo.get().find()",
    ],
    [
      "an initializer that names its own binding",
      "const limiter = crm.createLimiter({ onLimit: () => limiter.reset() });",
      "limiter.run()",
    ],
    [
      "an initializer and a function that name each other",
      "const cache = crm.createCache({ load: () => refresh() });\nfunction refresh() { return cache.reload(); }",
      "cache.get()",
    ],
  ])(
    "prunes %s that only a backend execute used",
    (_label, declaration, use) => {
      const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { crm } from "@/server/crm";
${declaration}
export default defineToolkit({
  invoices: {
    execute: async () => ${use},
    render: () => null,
  },
});`;
      const client = compileGenerative(src, { target: "client" }).code;
      expect(client).not.toContain("crm");
      const server = compileGenerative(src, { target: "server" }).code;
      expect(server).toContain("@/server/crm");
      expect(server).toContain(use);
    },
  );

  it("keeps mutually recursive helpers the render still uses", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { format } from "@/lib/format";
function even(n) { return n === 0 ? format(n) : odd(n - 1); }
function odd(n) { return n === 0 ? format(n) : even(n - 1); }
export default defineToolkit({
  parity: {
    execute: async () => even(2),
    render: () => odd(3),
  },
});`;
    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain("function even");
    expect(client).toContain("function odd");
    expect(client).toContain("@/lib/format");
  });

  it("keeps unused bindings whose initializers only name each other", () => {
    const src = minimalSource.replace(
      "export default",
      "const limiter = register({ onLimit: () => limiter.reset() });\nconst cache = register({ load: () => refresh() });\nfunction refresh() { return cache.reload(); }\nexport default",
    );
    const code = compileGenerative(src, { target: "client" }).code;
    expect(code).toContain("const limiter = register(");
    expect(code).toContain("const cache = register(");
    expect(code).toContain("function refresh");
  });

  it.each([
    [
      "an event listener",
      'const db = new Pool("SECRET");\ndb.on("error", console.error);',
    ],
    [
      "a listener on an imported handle",
      'import { db } from "@/server/handle";\ndb.on("error", console.error);',
    ],
    [
      "the client singleton assignment",
      'const g = globalThis as { db?: Pool };\nconst db = g.db ?? new Pool("SECRET");\nif (process.env.NODE_ENV !== "production") g.db = db;',
    ],
    ["a deferred assignment", 'let db: Pool;\ndb = new Pool("SECRET");'],
    [
      "a timer",
      'const db = new Pool("SECRET");\nsetInterval(() => db.ping(), 1000);',
    ],
    [
      "a statement on a binding a server helper wraps",
      'const pool = new Pool("SECRET");\nconst db = wrap(pool);\npool.on("error", console.error);',
    ],
  ])("prunes a server binding that %s touches", (_label, setup) => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { Pool, wrap } from "@/server/db";
${setup}
export default defineToolkit({
  weather: {
    execute: async () => db.query(),
    render: () => null,
  },
});`;
    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).not.toContain("SECRET");
    expect(client).not.toContain("@/server/");
    expect(client).not.toMatch(/\b(db|pool)\b/);
    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain(setup.split("\n").at(-1)!.replace(/;$/, ""));
  });

  it("keeps top-level statements on bindings the client uses or no region used", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { Chart, Line } from "chart";
import { tracker } from "@/tracker";
import { loadConfig } from "@/config";
Chart.register(Line);
tracker.start();
let label = "";
label = loadConfig().label;
export default defineToolkit({
  weather: {
    execute: async () => loadConfig().url,
    render: () => Chart.draw(label),
  },
});`;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain("Chart.register(Line)");
    expect(client).toContain("tracker.start()");
    expect(client).toContain("label = loadConfig().label");
    expect(client).toContain("@/config");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain(
      "line 9: a top-level statement keeps `loadConfig` in the client build",
    );
    warn.mockRestore();
  });

  it("keeps a bare assignment to a binding kept code reads", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
let count;
count = 1;
export default defineToolkit({
  weather: {
    execute: async () => 1,
    render: () => count,
  },
});`;
    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain("let count;");
    expect(client).toContain("count = 1");
  });

  it("keeps the uncompiled file out of the client source map", () => {
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
import { db } from "@/db";
export default defineToolkit({
  weather: {
    execute: async ({ city }) => db.weather.get(city),
    render: () => null,
  },
});`;
    const { map } = compileGenerative(src, {
      target: "client",
      sourceMaps: true,
      filename: "/app/toolkit.tsx",
    });
    expect(map).toBeTruthy();
    expect(JSON.stringify(map)).not.toContain("db.weather.get");
    expect(JSON.stringify(map)).not.toContain("@/db");
  });
});

describe("directive placement", () => {
  it.each([
    ['"use client";\n"use generative";\nexport default {};'],
    ['import x from "x";\n"use generative";\nexport default x;'],
    ['export const a = 1;\n"use generative";'],
  ])("rejects a directive that is not the first statement: %s", (source) => {
    expect(() => isGenerativeSource("/app/tool.ts", source)).toThrow(
      GenerativeCompileError,
    );
    expect(() => assertGenerativeDirectivePlacement(source)).toThrow(
      /must be the first statement/,
    );
  });

  it("checks a TS file that the JSX parser cannot read", () => {
    const source =
      'const id = <T,>(x: T) => x;\nconst cast = <string>id("a");\n"use generative";';
    expect(() => isGenerativeSource("/app/tool.mts", source)).toThrow(
      GenerativeCompileError,
    );
  });

  it("accepts a mention of the directive that is not a statement", () => {
    const source =
      'const DIRECTIVE = "use generative";\n// "use generative"\nexport default DIRECTIVE;';
    expect(isGenerativeSource("/app/tool.ts", source)).toBe(false);
  });

  it("accepts a leading directive in every JS/TS extension", () => {
    for (const ext of ["ts", "tsx", "mts", "cts", "js", "jsx", "mjs", "cjs"])
      expect(isGenerativeSource(`/app/tool.${ext}`, minimalSource)).toBe(true);
  });

  it("ignores files that are not JS/TS", () => {
    expect(isGenerativeSource("/app/tool.vue", 'x;\n"use generative";')).toBe(
      false,
    );
  });
});

describe("compileGenerative — diagnostics", () => {
  it("rejects a module without the directive", () => {
    expect(() =>
      compileGenerative(`export default {} satisfies Toolkit;`, {
        target: "server",
      }),
    ).toThrow(GenerativeCompileError);
  });

  it("strips a define-style wrapper and prunes its import", () => {
    const wrapped = `"use generative";
import { z } from "zod";
import { db } from "@/db";
import { defineToolkit } from "@assistant-ui/react";
export default defineToolkit({
  weather: {
    parameters: z.object({ city: z.string() }),
    execute: async ({ city }) => db.get(city),
    render: (props) => <span>{props.city}</span>,
  },
});`;
    const serverCode = compileGenerative(wrapped, { target: "server" }).code;
    // wrapper + its import gone; bare object with execute remains.
    expect(serverCode).not.toContain("defineToolkit");
    expect(serverCode).not.toContain("@assistant-ui/react");
    expect(serverCode).toContain("db.get");
    expect(serverCode).not.toContain("<span");

    const clientCode = compileGenerative(wrapped, { target: "client" }).code;
    expect(clientCode).not.toContain("defineToolkit");
    expect(clientCode).not.toContain("@assistant-ui/react");
    expect(clientCode).toContain("<span");
    expect(clientCode).not.toContain("@/db");
  });

  it("requires the defineToolkit() wrapper", () => {
    expect(() =>
      compileGenerative(
        `"use generative";\nexport default { a: { execute: async () => 1 } };`,
        { target: "server" },
      ),
    ).toThrow(/defineToolkit/);
    expect(() =>
      compileGenerative(`"use generative";\nexport default makeToolkit();`, {
        target: "server",
      }),
    ).toThrow(/defineToolkit/);
  });

  it("rejects a raw default export even when a defineToolkit exists elsewhere", () => {
    // The default export is what the runtime registers, so it must itself be
    // wrapped — an unrelated defineToolkit() must not let a bare object through.
    const src = `"use generative";
import { defineToolkit } from "@assistant-ui/react";
const unused = defineToolkit({ x: { execute: async () => 1, render: () => null } });
export default { weather: { execute: async () => 1, render: () => null } };`;
    expect(() => compileGenerative(src, { target: "client" })).toThrow(
      /default export must be defineToolkit/,
    );
  });

  it("rejects a tool that isn't an inline object literal", () => {
    expect(() =>
      compileGenerative(
        `"use generative";\nimport { defineToolkit } from "@assistant-ui/react";\nexport default defineToolkit({ weather: makeTool() });`,
        { target: "server" },
      ),
    ).toThrow(/tool "weather" cannot be `makeTool\(\)`/);
  });

  it("requires a render for human tools", () => {
    expect(() =>
      compileGenerative(
        `"use generative";\nimport { defineToolkit, humanTool } from "@assistant-ui/react";\nexport default defineToolkit({ ask: { execute: humanTool() } });`,
        { target: "client" },
      ),
    ).toThrow(/human tool "ask" must declare a `render`/);
  });

  it("falls back to an unnamed human tool diagnostic for computed keys", () => {
    expect(() =>
      compileGenerative(
        `"use generative";\nimport { defineToolkit, humanTool } from "@assistant-ui/react";\nconst ask = "ask";\nexport default defineToolkit({ [ask]: { execute: humanTool() } });`,
        { target: "client" },
      ),
    ).toThrow(/a human tool must declare a `render`/);
  });

  it("requires a render or renderText for frontend tools", () => {
    expect(() =>
      compileGenerative(
        `"use generative";\nimport { defineToolkit } from "@assistant-ui/react";\nexport default defineToolkit({ toast: { execute: async () => { "use client"; return 1; } } });`,
        { target: "client" },
      ),
    ).toThrow(/frontend tool "toast" must declare a `render` or `renderText`/);
  });

  it("falls back to an unnamed frontend tool diagnostic for computed keys", () => {
    expect(() =>
      compileGenerative(
        `"use generative";\nimport { defineToolkit } from "@assistant-ui/react";\nconst toast = "toast";\nexport default defineToolkit({ [toast]: { execute: async () => { "use client"; return 1; } } });`,
        { target: "client" },
      ),
    ).toThrow(/a frontend tool must declare a `render` or `renderText`/);
  });

  it("requires every tool to declare an execute", () => {
    expect(() =>
      compileGenerative(
        `"use generative";\nimport { defineToolkit } from "@assistant-ui/react";\nexport default defineToolkit({ ask: { render: () => null } });`,
        { target: "client" },
      ),
    ).toThrow(/tool "ask" must declare an `execute`/);
  });

  it("falls back to an unnamed execute diagnostic for computed keys", () => {
    expect(() =>
      compileGenerative(
        `"use generative";\nimport { defineToolkit } from "@assistant-ui/react";\nconst ask = "ask";\nexport default defineToolkit({ [ask]: { render: () => null } });`,
        { target: "client" },
      ),
    ).toThrow(/every tool must declare an `execute`/);
  });

  it("infers `human` from execute: humanTool() and drops it on both builds", () => {
    const src = `"use generative";\nimport { defineToolkit, humanTool } from "@assistant-ui/react";\nexport default defineToolkit({ ask: { execute: humanTool(), render: () => null } });`;
    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain('type: "human"');
    expect(server).not.toContain("humanTool"); // sentinel + its import pruned
    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain('type: "human"');
    expect(client).not.toContain("humanTool");
    expect(client).toContain("render");
  });

  it("keeps deprecated human-tool sentinels working", () => {
    for (const sentinel of ["hitl", "hitlTool"]) {
      const src = `"use generative";\nimport { defineToolkit, ${sentinel} } from "@assistant-ui/react";\nexport default defineToolkit({ ask: { execute: ${sentinel}(), render: () => null } });`;
      for (const target of ["client", "server"] as const) {
        const code = compileGenerative(src, { target }).code;
        expect(code).toContain('type: "human"');
        expect(code).not.toContain(sentinel);
      }
    }
  });

  it("rejects spread properties in providerTool config", () => {
    const src = `"use generative";
import { defineToolkit, providerTool } from "@assistant-ui/react";
const config = { providerId: "openai.web_search_preview", args: {} };
export default defineToolkit({
  web_search: {
    execute: providerTool({
      ...config,
    }),
  },
});`;

    expect(() => compileGenerative(src, { target: "server" })).toThrow(
      /can only contain object properties/,
    );
  });

  it("rejects object methods in providerTool config", () => {
    const src = `"use generative";
import { defineToolkit, providerTool } from "@assistant-ui/react";
export default defineToolkit({
  web_search: {
    execute: providerTool({
      providerId: "openai.web_search_preview",
      args: {},
      get providerOptions() {
        return {};
      },
    }),
  },
});`;

    expect(() => compileGenerative(src, { target: "server" })).toThrow(
      /can only contain object properties/,
    );
  });

  it("rejects function-valued properties in providerTool config", () => {
    const src = `"use generative";
import { defineToolkit, providerTool } from "@assistant-ui/react";
export default defineToolkit({
  web_search: {
    execute: providerTool({
      providerId: "openai.web_search_preview",
      args: {},
      providerOptions: () => ({}),
    }),
  },
});`;

    expect(() => compileGenerative(src, { target: "server" })).toThrow(
      /cannot contain function-valued properties/,
    );
  });

  it("rejects providerTool config properties that duplicate tool properties", () => {
    const src = `"use generative";
import { defineToolkit, providerTool } from "@assistant-ui/react";
export default defineToolkit({
  web_search: {
    providerId: "openai.web_search_preview",
    execute: providerTool({
      providerId: "openai.web_search_preview",
      args: {},
    }),
  },
});`;

    expect(() => compileGenerative(src, { target: "server" })).toThrow(
      /`providerTool\(\.\.\.\)` config for "web_search" duplicates "providerId"/,
    );
  });

  it("rejects duplicate providerTool config properties with the duplicated key", () => {
    const src = `"use generative";
import { defineToolkit, providerTool } from "@assistant-ui/react";
export default defineToolkit({
  web_search: {
    execute: providerTool({
      providerId: "openai.web_search_preview",
      providerId: "openai.web_search_preview_2",
      args: {},
    }),
  },
});`;

    expect(() => compileGenerative(src, { target: "server" })).toThrow(
      /`providerTool\(\.\.\.\)` config for "web_search" duplicates "providerId"/,
    );
  });

  it("infers `frontend` from a `use client` execute and keeps it client-side", () => {
    const src = `"use generative";\nimport { defineToolkit } from "@assistant-ui/react";\nimport { track } from "@/a";\nexport default defineToolkit({ t: { execute: async () => { "use client"; return track(); }, render: () => null } });`;
    const server = compileGenerative(src, { target: "server" }).code;
    expect(server).toContain('type: "frontend"');
    expect(server).not.toContain("track"); // frontend execute dropped on server
    const client = compileGenerative(src, { target: "client" }).code;
    expect(client).toContain('type: "frontend"');
    expect(client).toContain("track()");
  });

  it("detects generative modules by directive", () => {
    expect(isGenerativeModule(`"use generative";\nexport default {};`)).toBe(
      true,
    );
    expect(isGenerativeModule(`// a comment\n"use generative";\n`)).toBe(true);
    expect(isGenerativeModule(`"use generative"\nexport default {};`)).toBe(
      true,
    );
    expect(
      isGenerativeModule(`"use generative" // comment\nexport default {};`),
    ).toBe(true);
    expect(
      isGenerativeModule(`"use generative" /* comment */;\nexport default {};`),
    ).toBe(true);
    expect(isGenerativeModule(`export default {};`)).toBe(false);
    expect(
      isGenerativeModule(`"use generative" + suffix;\nexport default {};`),
    ).toBe(false);
    expect(
      isGenerativeModule(`"use generative"\n+ suffix;\nexport default {};`),
    ).toBe(false);
    expect(
      isGenerativeModule(`"use generative".toString();\nexport default {};`),
    ).toBe(false);
    expect(
      isGenerativeModule(`"use generative"\n.toString();\nexport default {};`),
    ).toBe(false);
    expect(
      isGenerativeModule(
        `"use generative" // comment\n+ suffix;\nexport default {};`,
      ),
    ).toBe(false);
    expect(
      isGenerativeModule(
        `"use generative" /* no line break */ + suffix;\nexport default {};`,
      ),
    ).toBe(false);
    expect(
      isGenerativeModule(
        `"use generative" /* first line\nsecond line */ + suffix;\nexport default {};`,
      ),
    ).toBe(false);
  });

  it("detects generative source files", () => {
    const source = `"use generative";\nexport default {};`;

    for (const filename of [
      "toolkit.ts",
      "toolkit.tsx",
      "toolkit.mts",
      "toolkit.cjsx",
    ]) {
      expect(isGenerativeSource(filename, source)).toBe(true);
    }

    expect(isGenerativeSource("toolkit.css", source)).toBe(false);
    expect(isGenerativeSource("toolkit.ts", "export default {};")).toBe(false);
  });
});

describe("backendless builds", () => {
  const source = `"use generative";
import { defineToolkit, humanTool } from "@assistant-ui/react";
import { JSONGenerativeUI } from "@assistant-ui/react-generative-ui";
const generative = new JSONGenerativeUI({ library: {} });
export default defineToolkit({
  toast: {
    parameters: { type: "object", properties: {} },
    execute: async () => {
      "use client";
      return 1;
    },
    render: () => null,
  },
  ask: {
    parameters: { type: "object", properties: {} },
    execute: humanTool(),
    render: () => null,
  },
  present: generative.present(),
});
`;

  it("does not mark client frontend/human tools with backend defaults", () => {
    const code = compileGenerative(source, {
      target: "client",
      backendless: true,
    }).code;
    expect(code).not.toContain("unstable_backendDefault: {");
    expect(code).toContain('type: "frontend"');
    expect(code).toContain('type: "human"');
  });

  it("strips the runtime marker from pass-through generative entries", () => {
    const code = compileGenerative(source, {
      target: "client",
      backendless: true,
    }).code;
    expect(code).toContain("generative.present()");
    expect(code).toContain("...tool");
  });

  it("leaves generative entries untouched without the flag", () => {
    const code = compileGenerative(source, { target: "client" }).code;
    expect(code).toContain("present: generative.present()");
    expect(code).not.toContain("...tool");
  });

  it("emits an identical server build with and without the flag", () => {
    const withFlag = compileGenerative(source, {
      target: "server",
      backendless: true,
    }).code;
    const withoutFlag = compileGenerative(source, { target: "server" }).code;
    expect(withFlag).toBe(withoutFlag);
  });
});

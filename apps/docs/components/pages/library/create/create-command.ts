import { configMatchesPreset } from "@/components/pages/playground/presets";
import type { BuilderConfig } from "@/components/pages/playground/types";
import { generateThemeCssVars } from "@/lib/builder-utils";
import { BASE_URL } from "@/lib/constants";
import { configIssue, encodeConfig } from "@/lib/playground-config-codec";
import { DEFAULT_TEMPLATE } from "./create-types";

export const PACKAGE_MANAGERS = ["npm", "pnpm", "yarn", "bun"] as const;
export type PackageManager = (typeof PACKAGE_MANAGERS)[number];
export type PackageManagerCommands = Record<PackageManager, string>;

export type CommandsOrIssue =
  | { ok: true; commands: PackageManagerCommands }
  | { ok: false; issue: string };

export type Look =
  | { kind: "preset"; id: string; url: string }
  | { kind: "custom"; url: string }
  | { kind: "invalid"; issue: string };

export const DEFAULT_PROJECT_NAME = "my-app";

const DEFAULT_PRESET_ID = "default";
const PRESET_BASE_URL = `${BASE_URL}/playground/init`;
const ADDABLE_NAME = /^[a-zA-Z0-9-/]+$/;
const PROJECT_NAME = /^[a-z0-9][a-z0-9._-]*$/;
const MAX_PROJECT_NAME_LENGTH = 214;
// cmd.exe caps a command line at 8191 characters, and hosts reject longer request lines.
const MAX_COMMAND_CONFIG_LENGTH = 7500;

const CLI_RUNNER: PackageManagerCommands = {
  npm: "npx assistant-ui@latest",
  pnpm: "pnpm dlx assistant-ui@latest",
  yarn: "npx assistant-ui@latest",
  bun: "bunx --bun assistant-ui@latest",
};

const SHADCN_RUNNER: PackageManagerCommands = {
  npm: "npx shadcn@latest",
  pnpm: "pnpm dlx shadcn@latest",
  yarn: "npx shadcn@latest",
  bun: "bunx --bun shadcn@latest",
};

// `create` installs with the package manager that launched it, and npx reports npm.
const CREATE_PM_FLAG: Partial<PackageManagerCommands> = {
  yarn: "--use-yarn",
};

const forEachPackageManager = (
  build: (pm: PackageManager) => string,
): PackageManagerCommands =>
  Object.fromEntries(
    PACKAGE_MANAGERS.map((pm) => [pm, build(pm)]),
  ) as PackageManagerCommands;

export function getLook(config: BuilderConfig): Look {
  const preset = configMatchesPreset(config);
  if (preset) {
    return {
      kind: "preset",
      id: preset.id,
      url: `${PRESET_BASE_URL}?preset=${preset.id}`,
    };
  }
  const issue = configIssue(config);
  if (issue) return { kind: "invalid", issue };
  const encoded = encodeConfig(config);
  if (encoded.length > MAX_COMMAND_CONFIG_LENGTH) {
    return {
      kind: "invalid",
      issue: "This look is too large for a command. Shorten its custom CSS.",
    };
  }
  return { kind: "custom", url: `${PRESET_BASE_URL}?c=${encoded}` };
}

export function projectNameIssue(name: string): string | undefined {
  if (name.length > MAX_PROJECT_NAME_LENGTH) return "Use a shorter name.";
  if (!PROJECT_NAME.test(name)) {
    return "Use lowercase letters, numbers, dots, dashes or underscores, starting with a letter or number.";
  }
  return undefined;
}

export function resolveProjectName(name: string): string {
  return projectNameIssue(name) === undefined ? name : DEFAULT_PROJECT_NAME;
}

export function isAddableName(name: string): boolean {
  return ADDABLE_NAME.test(name);
}

export type CreateCommandOptions = {
  template: string;
  config: BuilderConfig;
  projectName: string;
  skills: boolean;
  skipInstall: boolean;
};

export function getCreateCommands({
  template,
  config,
  projectName,
  skills,
  skipInstall,
}: CreateCommandOptions): CommandsOrIssue {
  const look = getLook(config);
  if (look.kind === "invalid") return { ok: false, issue: look.issue };

  const args = [
    "create",
    resolveProjectName(projectName),
    "-t",
    template || DEFAULT_TEMPLATE,
  ];
  if (look.kind === "preset" && look.id !== DEFAULT_PRESET_ID) {
    args.push("--preset", look.id);
  } else if (look.kind === "custom") {
    args.push("--preset", `"${look.url}"`);
  }
  args.push(skills ? "--skills" : "--no-skills");
  if (skipInstall) args.push("--skip-install");

  return {
    ok: true,
    commands: forEachPackageManager((pm) =>
      [CLI_RUNNER[pm], ...args, CREATE_PM_FLAG[pm]].filter(Boolean).join(" "),
    ),
  };
}

export function getAddCommands(
  names: readonly string[],
): PackageManagerCommands | null {
  const addable = [...new Set(names.filter(isAddableName))];
  if (addable.length === 0) return null;
  return forEachPackageManager(
    (pm) => `${CLI_RUNNER[pm]} add ${addable.join(" ")}`,
  );
}

export function getInitCommands(): PackageManagerCommands {
  return forEachPackageManager((pm) => `${CLI_RUNNER[pm]} init`);
}

export function getApplyLookCommands(config: BuilderConfig): CommandsOrIssue {
  const look = getLook(config);
  if (look.kind === "invalid") return { ok: false, issue: look.issue };
  return {
    ok: true,
    commands: forEachPackageManager(
      (pm) => `${SHADCN_RUNNER[pm]} add "${look.url}"`,
    ),
  };
}

function formatCssBlock(selector: string, vars: Record<string, string>) {
  const declarations = Object.entries(vars).map(
    ([name, value]) => `  ${name}: ${value};`,
  );
  return declarations.length
    ? `${selector} {\n${declarations.join("\n")}\n}`
    : "";
}

export function getThemeCss(config: BuilderConfig): string {
  return [
    formatCssBlock(":root", generateThemeCssVars(config.styles, "light")),
    formatCssBlock(".dark", generateThemeCssVars(config.styles, "dark")),
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function getPlaygroundHref(config: BuilderConfig): string {
  const preset = configMatchesPreset(config);
  if (preset) {
    return preset.id === DEFAULT_PRESET_ID
      ? "/playground"
      : `/playground?preset=${preset.id}`;
  }
  return `/playground?c=${encodeConfig(config)}`;
}

import { BASE_URL } from "@/lib/constants";
import {
  type CreateTheme,
  encodeTheme,
  isDefaultTheme,
  themeIssue,
  themeMatchesPreset,
} from "./create-theme";
import { type CreateItem, DEFAULT_TEMPLATE } from "./create-types";

export const PACKAGE_MANAGERS = ["npm", "pnpm", "yarn", "bun"] as const;
export type PackageManager = (typeof PACKAGE_MANAGERS)[number];
export type PackageManagerCommands = Record<PackageManager, string>;

export type CommandsOrIssue =
  | { ok: true; commands: PackageManagerCommands }
  | { ok: false; issue: string };

// Shared with the docs' install tabs so the reader's package manager carries across the site.
export const PACKAGE_MANAGER_STORAGE_KEY = "package-manager";
// CommandTabs announces a change in the same tab with this event.
export const PACKAGE_MANAGER_EVENT = `command-tabs:${PACKAGE_MANAGER_STORAGE_KEY}`;

export const DEFAULT_PROJECT_NAME = "my-app";

const THEME_ROUTE = "/library/create/theme";

const PROJECT_NAME = /^[a-z0-9][a-z0-9._-]*$/;
const MAX_PROJECT_NAME_LENGTH = 214;
// cmd.exe caps a command line at 8191 characters, and hosts reject longer request lines.
const MAX_COMMAND_URL_LENGTH = 7500;

/** Templates that keep no color tokens of their own, so a theme has nothing to change. */
const THEMELESS_TEMPLATES: ReadonlySet<string> = new Set(["vscode"]);

const CLI_RUNNER: PackageManagerCommands = {
  npm: "npx assistant-ui@latest",
  pnpm: "pnpm dlx assistant-ui@latest",
  yarn: "npx assistant-ui@latest",
  bun: "bunx --bun assistant-ui@latest",
};

const PACKAGE_RUNNER: PackageManagerCommands = {
  npm: "npx",
  pnpm: "pnpm dlx",
  yarn: "npx",
  bun: "bunx --bun",
};

const INSTALL: PackageManagerCommands = {
  npm: "npm install",
  pnpm: "pnpm add",
  yarn: "yarn add",
  bun: "bun add",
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

export const templateTakesTheme = (template: string) =>
  !THEMELESS_TEMPLATES.has(template);

/** The registry item URL that installs the theme. */
export function themeUrl(theme: CreateTheme): string {
  const base = `${BASE_URL}${THEME_ROUTE}`;
  if (isDefaultTheme(theme)) return base;
  const preset = themeMatchesPreset(theme);
  if (preset) return `${base}?preset=${preset.id}`;
  return `${base}?c=${encodeTheme(theme)}`;
}

function themeUrlOrIssue(
  theme: CreateTheme,
): { ok: true; url: string } | { ok: false; issue: string } {
  const issue = themeIssue(theme);
  if (issue) return { ok: false, issue };
  const url = themeUrl(theme);
  if (url.length > MAX_COMMAND_URL_LENGTH) {
    return { ok: false, issue: "This theme is too long for a command." };
  }
  return { ok: true, url };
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

export type CreateCommandOptions = {
  template: string;
  theme: CreateTheme;
  name: string;
  skills: boolean;
  skipInstall: boolean;
};

export function getCreateCommands({
  template,
  theme,
  name,
  skills,
  skipInstall,
}: CreateCommandOptions): CommandsOrIssue {
  const templateName = template || DEFAULT_TEMPLATE;
  const args = ["create", resolveProjectName(name), "-t", templateName];

  if (templateTakesTheme(templateName)) {
    const result = themeUrlOrIssue(theme);
    if (!result.ok) return result;
    args.push("--preset", `"${result.url}"`);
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

export function getInitCommands(): PackageManagerCommands {
  return forEachPackageManager((pm) => `${CLI_RUNNER[pm]} init`);
}

export function getApplyThemeCommands(theme: CreateTheme): CommandsOrIssue {
  const result = themeUrlOrIssue(theme);
  if (!result.ok) return result;
  return {
    ok: true,
    commands: forEachPackageManager(
      (pm) => `${PACKAGE_RUNNER[pm]} shadcn@latest add "${result.url}"`,
    ),
  };
}

/** The item's own install command in each package manager's form, or null when it has none. */
export function getItemCommands(
  item: Pick<CreateItem, "command">,
): PackageManagerCommands | null {
  const command = item.command?.trim();
  if (!command) return null;
  const cli = /^npx assistant-ui@latest (.+)$/.exec(command)?.[1];
  if (cli) return forEachPackageManager((pm) => `${CLI_RUNNER[pm]} ${cli}`);
  const install = /^npm install (.+)$/.exec(command)?.[1];
  if (install)
    return forEachPackageManager((pm) => `${INSTALL[pm]} ${install}`);
  const run = /^npx (.+)$/.exec(command)?.[1];
  if (run) return forEachPackageManager((pm) => `${PACKAGE_RUNNER[pm]} ${run}`);
  return forEachPackageManager(() => command);
}

import { describe, expect, it } from "vitest";
import {
  type CreateCommandOptions,
  getApplyThemeCommands,
  getCreateCommands,
  getInitCommands,
  getItemCommands,
  projectNameIssue,
  resolveProjectName,
  themeUrl,
} from "./create-command";
import {
  type CreateTheme,
  DEFAULT_THEME,
  decodeTheme,
  presetById,
} from "./create-theme";

const ocean = presetById("ocean")!.theme;
const custom: CreateTheme = {
  ...DEFAULT_THEME,
  tint: 17,
  accent: { kind: "custom", light: "#ff5500", dark: "#ffaa00" },
};
const invalid: CreateTheme = {
  ...DEFAULT_THEME,
  accent: { kind: "custom", light: "red", dark: "#000000" },
};

const create = (overrides: Partial<CreateCommandOptions>) =>
  getCreateCommands({
    template: "default",
    theme: DEFAULT_THEME,
    name: "my-app",
    skills: true,
    skipInstall: false,
    ...overrides,
  });

const createdWith = (overrides: Partial<CreateCommandOptions>) => {
  const result = create(overrides);
  if (!result.ok) throw new Error(result.issue);
  return result.commands;
};

const quotedUrlIn = (command: string) => {
  const url = /"([^"]+)"/.exec(command)?.[1];
  if (!url) throw new Error(`No quoted URL in ${command}`);
  return new URL(url);
};

describe("create command", () => {
  it("prints the default setup for each package manager", () => {
    expect(createdWith({})).toEqual({
      npm: 'npx assistant-ui@latest create my-app -t default --preset "https://www.assistant-ui.com/library/create/theme" --skills',
      pnpm: 'pnpm dlx assistant-ui@latest create my-app -t default --preset "https://www.assistant-ui.com/library/create/theme" --skills',
      yarn: 'npx assistant-ui@latest create my-app -t default --preset "https://www.assistant-ui.com/library/create/theme" --skills --use-yarn',
      bun: 'bunx --bun assistant-ui@latest create my-app -t default --preset "https://www.assistant-ui.com/library/create/theme" --skills',
    });
  });

  it("always names the template", () => {
    expect(createdWith({ template: "" }).npm).toContain(" -t default ");
    expect(createdWith({ template: "mcp", theme: ocean }).npm).toMatch(
      /^npx assistant-ui@latest create my-app -t mcp --preset "/,
    );
  });

  it("passes a preset theme as a quoted https URL naming the preset", () => {
    const url = quotedUrlIn(createdWith({ theme: ocean }).pnpm);
    expect(url.href).toBe(
      "https://www.assistant-ui.com/library/create/theme?preset=ocean",
    );
  });

  it("passes a custom theme as a URL that decodes to the same theme", () => {
    const command = createdWith({ theme: custom }).npm;
    expect(command).toMatch(/ --preset "https:\/\/[^"\s]+" --skills$/);
    const url = quotedUrlIn(command);
    expect(url.origin + url.pathname).toBe(
      "https://www.assistant-ui.com/library/create/theme",
    );
    expect(decodeTheme(url.searchParams.get("c")!)).toEqual(custom);
    expect(command.length).toBeLessThan(7500);
  });

  it("passes the default theme, since templates ship their own tokens", () => {
    expect(quotedUrlIn(createdWith({}).npm).href).toBe(
      "https://www.assistant-ui.com/library/create/theme",
    );
  });

  it("leaves the theme out for the VS Code template", () => {
    expect(createdWith({ template: "vscode", theme: ocean }).npm).toBe(
      "npx assistant-ui@latest create my-app -t vscode --skills",
    );
    expect(create({ template: "vscode", theme: invalid }).ok).toBe(true);
  });

  it("shows why a theme that cannot be linked has no command", () => {
    const result = create({ theme: invalid });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issue).toMatch(/hex/);
  });

  it("turns agent skills off and skips installing on request", () => {
    expect(createdWith({ skills: false, skipInstall: true }).bun).toBe(
      'bunx --bun assistant-ui@latest create my-app -t default --preset "https://www.assistant-ui.com/library/create/theme" --no-skills --skip-install',
    );
  });

  it("uses the project name when it is a safe folder name", () => {
    expect(createdWith({ name: "support-bot.v2" }).npm).toContain(
      " create support-bot.v2 ",
    );
  });

  it.each(["", "My App", "../app", "-rf", ".hidden", "a/b", "app;rm"])(
    "falls back to my-app for %j",
    (name) => {
      expect(projectNameIssue(name)).toBeTypeOf("string");
      expect(resolveProjectName(name)).toBe("my-app");
      expect(createdWith({ name }).npm).toContain(" create my-app ");
    },
  );
});

describe("theme URL", () => {
  it("needs no query for the default theme", () => {
    expect(themeUrl(DEFAULT_THEME)).toBe(
      "https://www.assistant-ui.com/library/create/theme",
    );
    expect(themeUrl(presetById("assistant-ui")!.theme)).toBe(
      "https://www.assistant-ui.com/library/create/theme",
    );
  });

  it("names a preset and encodes anything else", () => {
    expect(new URL(themeUrl(ocean)).searchParams.get("preset")).toBe("ocean");
    const url = new URL(themeUrl(custom));
    expect(url.searchParams.has("preset")).toBe(false);
    expect(decodeTheme(url.searchParams.get("c")!)).toEqual(custom);
  });
});

describe("existing project", () => {
  it("sets up with init", () => {
    expect(getInitCommands()).toEqual({
      npm: "npx assistant-ui@latest init",
      pnpm: "pnpm dlx assistant-ui@latest init",
      yarn: "npx assistant-ui@latest init",
      bun: "bunx --bun assistant-ui@latest init",
    });
  });

  it("applies the theme through shadcn", () => {
    expect(getApplyThemeCommands(ocean)).toEqual({
      ok: true,
      commands: {
        npm: 'npx shadcn@latest add "https://www.assistant-ui.com/library/create/theme?preset=ocean"',
        pnpm: 'pnpm dlx shadcn@latest add "https://www.assistant-ui.com/library/create/theme?preset=ocean"',
        yarn: 'npx shadcn@latest add "https://www.assistant-ui.com/library/create/theme?preset=ocean"',
        bun: 'bunx --bun shadcn@latest add "https://www.assistant-ui.com/library/create/theme?preset=ocean"',
      },
    });
  });

  it("applies a custom theme by its encoded form", () => {
    const result = getApplyThemeCommands(custom);
    if (!result.ok) throw new Error(result.issue);
    const url = quotedUrlIn(result.commands.npm);
    expect(decodeTheme(url.searchParams.get("c")!)).toEqual(custom);
  });

  it("has no command for a theme that cannot be linked", () => {
    expect(getApplyThemeCommands(invalid).ok).toBe(false);
  });
});

describe("item commands", () => {
  it("is absent for an item without a command", () => {
    expect(getItemCommands({ command: null })).toBeNull();
  });

  it("runs the assistant-ui CLI with each package manager", () => {
    expect(
      getItemCommands({ command: "npx assistant-ui@latest add reasoning" }),
    ).toEqual({
      npm: "npx assistant-ui@latest add reasoning",
      pnpm: "pnpm dlx assistant-ui@latest add reasoning",
      yarn: "npx assistant-ui@latest add reasoning",
      bun: "bunx --bun assistant-ui@latest add reasoning",
    });
  });

  it("installs a package with each package manager", () => {
    expect(
      getItemCommands({ command: "npm install @assistant-ui/react" }),
    ).toEqual({
      npm: "npm install @assistant-ui/react",
      pnpm: "pnpm add @assistant-ui/react",
      yarn: "yarn add @assistant-ui/react",
      bun: "bun add @assistant-ui/react",
    });
  });

  it("runs another package's binary with each package manager", () => {
    expect(
      getItemCommands({
        command: "npx skills add assistant-ui/skills --skill assistant-ui",
      }),
    ).toEqual({
      npm: "npx skills add assistant-ui/skills --skill assistant-ui",
      pnpm: "pnpm dlx skills add assistant-ui/skills --skill assistant-ui",
      yarn: "npx skills add assistant-ui/skills --skill assistant-ui",
      bun: "bunx --bun skills add assistant-ui/skills --skill assistant-ui",
    });
  });
});

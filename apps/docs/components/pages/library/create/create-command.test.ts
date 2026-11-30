import { describe, expect, it } from "vitest";
import { getPresetById } from "@/components/pages/playground/presets";
import {
  type BuilderConfig,
  DEFAULT_CONFIG,
} from "@/components/pages/playground/types";
import { decodeConfig } from "@/lib/playground-config-codec";
import {
  getAddCommands,
  getApplyLookCommands,
  getCreateCommands,
  getInitCommands,
  getPlaygroundHref,
  getThemeCss,
  projectNameIssue,
  resolveProjectName,
} from "./create-command";

const withAccent = (accent: string): BuilderConfig => ({
  ...DEFAULT_CONFIG,
  styles: {
    ...DEFAULT_CONFIG.styles,
    colors: { accent: { light: accent, dark: accent } },
  },
});

const custom = withAccent("#ff5500");
const refused: BuilderConfig = {
  ...DEFAULT_CONFIG,
  components: { ...DEFAULT_CONFIG.components, loadingText: "a".repeat(81) },
};
const chatgpt = getPresetById("chatgpt")!.config;

const create = (overrides: Partial<Parameters<typeof getCreateCommands>[0]>) =>
  getCreateCommands({
    template: "default",
    config: DEFAULT_CONFIG,
    projectName: "my-app",
    skills: true,
    skipInstall: false,
    ...overrides,
  });

const createdWith = (
  overrides: Partial<Parameters<typeof getCreateCommands>[0]>,
) => {
  const result = create(overrides);
  if (!result.ok) throw new Error(result.issue);
  return result.commands;
};

const presetUrlIn = (command: string) => {
  const url = /--preset "([^"]+)"/.exec(command)?.[1];
  if (!url) throw new Error(`No preset URL in ${command}`);
  return new URL(url);
};

describe("create command", () => {
  it("prints the default setup for each package manager", () => {
    expect(createdWith({})).toEqual({
      npm: "npx assistant-ui@latest create my-app -t default --skills",
      pnpm: "pnpm dlx assistant-ui@latest create my-app -t default --skills",
      yarn: "npx assistant-ui@latest create my-app -t default --skills --use-yarn",
      bun: "bunx --bun assistant-ui@latest create my-app -t default --skills",
    });
  });

  it("always names the template", () => {
    expect(createdWith({ template: "mcp", config: chatgpt }).npm).toBe(
      "npx assistant-ui@latest create my-app -t mcp --preset chatgpt --skills",
    );
  });

  it("passes a matching preset by its id", () => {
    expect(createdWith({ config: chatgpt }).pnpm).toContain(
      " --preset chatgpt ",
    );
  });

  it("passes a custom look as a quoted https URL that decodes to the same config", () => {
    const url = presetUrlIn(createdWith({ config: custom }).npm);
    expect(url.protocol).toBe("https:");
    expect(url.origin + url.pathname).toBe(
      "https://www.assistant-ui.com/playground/init",
    );
    expect(decodeConfig(url.searchParams.get("c")!)).toEqual(custom);
  });

  it("shows why a look the install route would refuse has no command", () => {
    const result = create({ config: refused });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issue).toContain("components.loadingText");
  });

  it("turns agent skills off and skips installing on request", () => {
    expect(createdWith({ skills: false, skipInstall: true }).bun).toBe(
      "bunx --bun assistant-ui@latest create my-app -t default --no-skills --skip-install",
    );
  });

  it("uses the project name when it is a safe folder name", () => {
    expect(createdWith({ projectName: "support-bot.v2" }).npm).toContain(
      " create support-bot.v2 ",
    );
  });

  it.each(["", "My App", "../app", "-rf", ".hidden", "a/b", "app;rm"])(
    "falls back to my-app for %j",
    (projectName) => {
      expect(projectNameIssue(projectName)).toBeTypeOf("string");
      expect(resolveProjectName(projectName)).toBe("my-app");
      expect(createdWith({ projectName }).npm).toContain(" create my-app ");
    },
  );
});

describe("add command", () => {
  it("is absent when nothing is chosen", () => {
    expect(getAddCommands([])).toBeNull();
  });

  it("adds the chosen names in each package manager's form", () => {
    expect(getAddCommands(["reasoning", "tool-group"])).toEqual({
      npm: "npx assistant-ui@latest add reasoning tool-group",
      pnpm: "pnpm dlx assistant-ui@latest add reasoning tool-group",
      yarn: "npx assistant-ui@latest add reasoning tool-group",
      bun: "bunx --bun assistant-ui@latest add reasoning tool-group",
    });
  });

  it("drops names the CLI would refuse and repeats none", () => {
    expect(
      getAddCommands(["reasoning", "a b", "x;rm", "reasoning", "elements/x"])
        ?.npm,
    ).toBe("npx assistant-ui@latest add reasoning elements/x");
    expect(getAddCommands(["$(boom)"])).toBeNull();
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

  it("applies a preset look through shadcn", () => {
    const result = getApplyLookCommands(chatgpt);
    expect(result).toEqual({
      ok: true,
      commands: {
        npm: 'npx shadcn@latest add "https://www.assistant-ui.com/playground/init?preset=chatgpt"',
        pnpm: 'pnpm dlx shadcn@latest add "https://www.assistant-ui.com/playground/init?preset=chatgpt"',
        yarn: 'npx shadcn@latest add "https://www.assistant-ui.com/playground/init?preset=chatgpt"',
        bun: 'bunx --bun shadcn@latest add "https://www.assistant-ui.com/playground/init?preset=chatgpt"',
      },
    });
  });

  it("applies a custom look by its encoded config", () => {
    const result = getApplyLookCommands(custom);
    if (!result.ok) throw new Error(result.issue);
    const url = /"([^"]+)"/.exec(result.commands.npm)![1]!;
    expect(decodeConfig(new URL(url).searchParams.get("c")!)).toEqual(custom);
  });

  it("has no look command for a refused config", () => {
    expect(getApplyLookCommands(refused).ok).toBe(false);
  });

  it("refuses a look whose link is too long for a command line", () => {
    const long: BuilderConfig = {
      ...DEFAULT_CONFIG,
      customCSS: `/*${"a".repeat(19_000)}*/`,
    };
    expect(getApplyLookCommands(long).ok).toBe(false);
    expect(create({ config: long }).ok).toBe(false);
  });
});

describe("theme", () => {
  it("prints the accent for light and dark", () => {
    const css = getThemeCss(withAccent("#ff5500"));
    expect(css).toMatch(/^:root \{\n {2}--aui-accent: #ff5500;/);
    expect(css).toContain("\n\n.dark {\n  --aui-accent: #ff5500;");
  });

  it("links the playground to the same look", () => {
    expect(getPlaygroundHref(DEFAULT_CONFIG)).toBe("/playground");
    expect(getPlaygroundHref(chatgpt)).toBe("/playground?preset=chatgpt");
    const href = new URL(getPlaygroundHref(custom), "https://x.test");
    expect(href.pathname).toBe("/playground");
    expect(decodeConfig(href.searchParams.get("c")!)).toEqual(custom);
  });
});

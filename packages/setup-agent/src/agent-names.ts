export const AGENT_NAMES: Readonly<Record<string, string>> = {
  claude: "Claude Code",
  codex: "Codex",
  cursor: "Cursor",
  gemini: "Gemini CLI",
  copilot: "Copilot CLI",
  amp: "Amp",
  opencode: "OpenCode",
  cline: "Cline",
  aider: "Aider",
  goose: "Goose",
  warp: "Warp",
  windsurf: "Windsurf",
  kiro: "Kiro",
  junie: "Junie",
  qwen: "Qwen Code",
  roo: "Roo Code",
  zed: "Zed",
  augment: "Augment",
  droid: "Factory Droid",
  crush: "Crush",
};

/** The display name for an agent kind the CLI reported, or `undefined` for one it has no name for. */
export const agentKindName = (kind: string | null | undefined) =>
  kind != null && Object.hasOwn(AGENT_NAMES, kind)
    ? AGENT_NAMES[kind]
    : undefined;

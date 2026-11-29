import type { ToolSet } from "ai";
import { agentsFamily } from "./agents";
import { knowledgeFamily } from "./knowledge";
import { structuredFamily } from "./structured";
import { toolUseFamily } from "./tool-use";
import type { Scenario, ToolFamily } from "./types";

export const FAMILIES: readonly ToolFamily[] = [
  toolUseFamily,
  knowledgeFamily,
  structuredFamily,
  agentsFamily,
];

export const LIVE_TOOLS: ToolSet = Object.assign(
  {},
  ...FAMILIES.map((family) => family.liveTools),
);

export const SCENARIOS: readonly Scenario[] = FAMILIES.flatMap(
  (family) => family.scenarios,
);

/** Prompt library and palette entries, grouped by family. */
export const PROMPT_GROUPS = FAMILIES.map((family) => ({
  label: family.label,
  prompts: family.scenarios.map(({ id, title, prompt, command }) => ({
    id,
    title,
    prompt,
    command,
  })),
}));

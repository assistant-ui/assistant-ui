import type { SkillPrompt } from "./skill-demo";
import { assistantUi } from "./assistant-ui";
import { cloud } from "./cloud";
import { copilots } from "./copilots";
import { elements } from "./elements";
import { generativeUi } from "./generative-ui";
import { ink } from "./ink";
import { markdown } from "./markdown";
import { observability } from "./observability";
import { primitives } from "./primitives";
import { reactMcp } from "./react-mcp";
import { reactNative } from "./react-native";
import { runtime } from "./runtime";
import { setup } from "./setup";
import { streaming } from "./streaming";
import { threadList } from "./thread-list";
import { tools } from "./tools";
import { update } from "./update";

/** Each skill's demo script, by the skill's name. */
export const SKILL_DEMOS: Record<string, readonly SkillPrompt[]> = {
  "assistant-ui": assistantUi,
  cloud,
  copilots,
  elements,
  "generative-ui": generativeUi,
  ink,
  markdown,
  observability,
  primitives,
  "react-mcp": reactMcp,
  "react-native": reactNative,
  runtime,
  setup,
  streaming,
  "thread-list": threadList,
  tools,
  update,
};

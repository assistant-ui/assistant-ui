"use client";

import type { ToolCallMessagePartComponent } from "@assistant-ui/react";
import { agentsToolUIs } from "./agents";
import { knowledgeToolUIs } from "./knowledge";
import { structuredToolUIs } from "./structured";
import { toolUseToolUIs } from "./tool-use";

/** Every tool's renderer, by tool name. */
export const TOOL_UIS: Record<string, ToolCallMessagePartComponent> = {
  ...toolUseToolUIs,
  ...knowledgeToolUIs,
  ...structuredToolUIs,
  ...agentsToolUIs,
};

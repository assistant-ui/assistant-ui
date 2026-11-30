import { useMemo } from "react";
import { useCustomTools, type CustomTool } from "./custom-tools";

/* Everything the / menu, the prompt library, the palette and the empty chat offer: the tools the person made. */

export interface ToolPrompt {
  id: string;
  title: string;
  /** The message it sends. */
  prompt: string;
  /** The slash command, without the slash. */
  command: string;
  description: string;
}

/** Names a made tool can't take: the / command that opens the prompt library. */
export const TAKEN_NAMES: ReadonlySet<string> = new Set(["prompts"]);

/** The message that asks for a made tool, with its first input's example. */
export function madePrompt(tool: CustomTool) {
  const example = tool.inputs.find((input) => input.example)?.example;
  return `Use ${tool.name}${example ? ` for ${example}` : ""}.`;
}

/** The tools the person made and turned on. */
export function useToolPrompts(): readonly ToolPrompt[] {
  const tools = useCustomTools();
  return useMemo(
    () =>
      tools
        .filter((tool) => tool.on)
        .map((tool) => ({
          id: `made-${tool.id}`,
          title: `Use ${tool.name}`,
          prompt: madePrompt(tool),
          command: tool.name,
          description: tool.description,
        })),
    [tools],
  );
}

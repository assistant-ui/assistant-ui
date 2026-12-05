import type { ToolCallMessagePart } from "../../types/message";

export const hasFinalResult = (part: ToolCallMessagePart) =>
  part.result !== undefined && part.isPreliminary !== true;

import type { AssistantStreamChunk, PartInit } from "../AssistantStreamChunk";
import type { ToolCallPart } from "../utils/types";
import type { ReadonlyJSONValue } from "../../utils";
import { IncrementalJsonObjectParser } from "../../utils/json/incremental-json-object-parser";

export const createToolCallPart = (
  partInit: PartInit & { type: "tool-call" },
): ToolCallPart => ({
  type: "tool-call",
  state: "partial-call",
  status: { type: "running", isArgsComplete: false },
  toolCallId: partInit.toolCallId,
  toolName: partInit.toolName,
  argsText: "",
  args: {},
  timing: { startedAt: Date.now() },
  ...(partInit.providerExecuted && { providerExecuted: true }),
  ...(partInit.parentId && { parentId: partInit.parentId }),
});

const applyResult = (
  part: ToolCallPart,
  chunk: AssistantStreamChunk & { type: "result" },
): ToolCallPart => {
  const isPreliminary = chunk.isPreliminary === true;
  if (isPreliminary && part.state === "result") return part;
  const {
    isPreliminary: _isPreliminary,
    modelContent: _modelContent,
    artifact: _artifact,
    messages: _messages,
    ...basePart
  }: typeof part & { readonly messages?: ReadonlyJSONValue } = part;
  const runningStatus =
    part.status.type === "running"
      ? part.status
      : {
          type: "running" as const,
          isArgsComplete: part.state !== "partial-call",
        };
  if (isPreliminary) {
    return {
      ...basePart,
      state: part.state === "partial-call" ? "partial-call" : "call",
      ...(chunk.artifact !== undefined ? { artifact: chunk.artifact } : {}),
      result: chunk.result,
      isError: chunk.isError ?? false,
      isPreliminary: true,
      ...(chunk.modelContent !== undefined
        ? { modelContent: chunk.modelContent }
        : {}),
      ...(chunk.messages !== undefined ? { messages: chunk.messages } : {}),
      status: runningStatus,
    };
  }

  return {
    ...basePart,
    state: "result",
    ...(part.timing !== undefined
      ? {
          timing: {
            ...part.timing,
            completedAt: part.timing.completedAt ?? Date.now(),
          },
        }
      : {}),
    ...(chunk.artifact !== undefined ? { artifact: chunk.artifact } : {}),
    result: chunk.result,
    isError: chunk.isError ?? false,
    ...(chunk.modelContent !== undefined
      ? { modelContent: chunk.modelContent }
      : {}),
    ...(chunk.messages !== undefined ? { messages: chunk.messages } : {}),
    status: { type: "complete", reason: "stop" },
  };
};

export type ToolCallChunk = AssistantStreamChunk & {
  type:
    | "text-delta"
    | "tool-call-args-text-finish"
    | "tool-call-approval"
    | "result"
    | "part-finish";
};

export const createToolCallUpdater = () => {
  const parserByPart = new WeakMap<ToolCallPart, IncrementalJsonObjectParser>();
  // Parsers are looked up by part identity. A replacement part whose argsText
  // is unchanged takes over the parser of the part it replaces, so that the
  // next delta appends to it instead of parsing the whole argsText again.
  const keepParser = (part: ToolCallPart, updatedPart: ToolCallPart) => {
    const parser = parserByPart.get(part);
    if (parser) parserByPart.set(updatedPart, parser);
    return updatedPart;
  };
  return (part: ToolCallPart, chunk: ToolCallChunk): ToolCallPart => {
    switch (chunk.type) {
      case "text-delta": {
        const newArgsText = part.argsText + chunk.textDelta;

        const existingParser = parserByPart.get(part);
        const parser = existingParser
          ? existingParser.append(chunk.textDelta)
          : newArgsText.length === 0
            ? IncrementalJsonObjectParser.from("")
            : IncrementalJsonObjectParser.from(newArgsText, part.args);
        const newArgs = parser.currentArgs;

        const updatedPart = { ...part, argsText: newArgsText, args: newArgs };
        parserByPart.set(updatedPart, parser);
        return updatedPart;
      }
      case "tool-call-args-text-finish":
        if (part.state !== "partial-call") return part;

        return keepParser(part, {
          ...part,
          args: parserByPart.get(part)?.finalArgs ?? part.args,
          state: "call",
          status:
            part.status.type === "running"
              ? { type: "running", isArgsComplete: true }
              : part.status,
        });
      case "tool-call-approval":
        return keepParser(part, { ...part, approval: chunk.approval });
      case "result":
        return keepParser(part, applyResult(part, chunk));
      case "part-finish":
        if (part.isPreliminary) return part;

        return keepParser(part, {
          ...part,
          args: parserByPart.get(part)?.finalArgs ?? part.args,
          status: { type: "complete", reason: "unknown" },
        });
    }
  };
};

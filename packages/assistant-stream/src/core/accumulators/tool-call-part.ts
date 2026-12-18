import type { AssistantStreamChunk, PartInit } from "../AssistantStreamChunk";
import type { ToolCallPart } from "../utils/types";
import type { ReadonlyJSONValue } from "../../utils";
import { IncrementalJsonObjectParser } from "../../utils/json/incremental-json-object-parser";
import type { WarnOnce } from "./message-parts";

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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// The `messages` of a result is untyped JSON, yet consumers of the part iterate
// it as thread messages, nested tool calls included, and trust that shape.
export const isNestedMessages = (value: unknown): boolean => {
  const pending = [value];
  while (pending.length > 0) {
    const messages = pending.pop();
    if (!Array.isArray(messages)) return false;
    for (const message of messages) {
      if (
        !isRecord(message) ||
        typeof message["role"] !== "string" ||
        (message["status"] != null && !isRecord(message["status"])) ||
        !Array.isArray(message["content"])
      )
        return false;
      for (const part of message["content"]) {
        if (!isRecord(part) || typeof part["type"] !== "string") return false;
        if (part["type"] === "tool-call" && part["messages"] !== undefined)
          pending.push(part["messages"]);
      }
    }
  }
  return true;
};

const applyResult = (
  part: ToolCallPart,
  chunk: AssistantStreamChunk & { type: "result" },
  warnOnce: WarnOnce,
): ToolCallPart => {
  const isPreliminary = chunk.isPreliminary === true;
  if (isPreliminary && part.state === "result") return part;
  const hasMessages = isNestedMessages(chunk.messages);
  if (chunk.messages !== undefined && !hasMessages) {
    warnOnce(
      "invalid-result-messages",
      "Dropped result messages: not a list of messages with content parts",
    );
  }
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
      ...(hasMessages ? { messages: chunk.messages } : {}),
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
    ...(hasMessages ? { messages: chunk.messages } : {}),
    status: { type: "complete", reason: "stop" },
  };
};

export type ToolCallChunk = AssistantStreamChunk & {
  type:
    | "text-delta"
    | "tool-call-args-text-finish"
    | "tool-call-approval"
    | "result";
};

export const createToolCallUpdater = (warnOnce: WarnOnce) => {
  const parserByPart = new WeakMap<ToolCallPart, IncrementalJsonObjectParser>();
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

        return {
          ...part,
          state: "call",
          status:
            part.status.type === "running"
              ? { type: "running", isArgsComplete: true }
              : part.status,
        };
      case "tool-call-approval":
        return { ...part, approval: chunk.approval };
      case "result":
        return applyResult(part, chunk, warnOnce);
    }
  };
};

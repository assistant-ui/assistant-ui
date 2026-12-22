import type { AssistantStreamChunk, PartInit } from "../AssistantStreamChunk";
import type { ToolCallPart } from "../utils/types";
import type { ReadonlyJSONValue } from "../../utils";
import {
  advanceJsonDepth,
  type JsonTextDepth,
} from "../../utils/json/json-depth";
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

const MESSAGE_ROLES = new Set(["assistant", "user", "system"]);

// The `messages` of a result is untyped JSON, yet consumers of the part iterate
// it as thread messages, nested tool calls included, and trust that shape. A
// direct ToolResponse is not JSON and may nest a list inside itself, so a list
// seen twice is rejected rather than walked forever.
export const isNestedMessages = (value: unknown): boolean => {
  const pending = [value];
  const seen = new Set<unknown>();
  while (pending.length > 0) {
    const messages = pending.pop();
    if (!Array.isArray(messages) || seen.has(messages)) return false;
    seen.add(messages);
    for (const message of messages) {
      if (
        !isRecord(message) ||
        !MESSAGE_ROLES.has(message["role"] as string) ||
        (message["status"] != null && !isRecord(message["status"])) ||
        (message["attachments"] !== undefined &&
          !Array.isArray(message["attachments"])) ||
        !Array.isArray(message["content"])
      )
        return false;
      for (const part of message["content"]) {
        if (!isRecord(part) || typeof part["type"] !== "string") return false;
        if (
          (part["type"] === "text" || part["type"] === "reasoning") &&
          typeof part["text"] !== "string"
        )
          return false;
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
    | "result"
    | "part-finish";
};

export const createToolCallUpdater = (warnOnce: WarnOnce) => {
  const stateByPart = new WeakMap<
    ToolCallPart,
    { parser: IncrementalJsonObjectParser; depth: JsonTextDepth }
  >();
  // Parsers are looked up by part identity. A replacement part whose argsText
  // is unchanged takes over the parser of the part it replaces, so that the
  // next delta appends to it instead of parsing the whole argsText again.
  const keepParser = (part: ToolCallPart, updatedPart: ToolCallPart) => {
    const state = stateByPart.get(part);
    if (state) stateByPart.set(updatedPart, state);
    return updatedPart;
  };
  return (part: ToolCallPart, chunk: ToolCallChunk): ToolCallPart => {
    switch (chunk.type) {
      case "text-delta": {
        const newArgsText = part.argsText + chunk.textDelta;

        const existing = stateByPart.get(part);
        const depth = advanceJsonDepth(
          existing ? chunk.textDelta : newArgsText,
          existing?.depth,
        );
        const parser = existing
          ? existing.parser.append(chunk.textDelta)
          : newArgsText.length === 0
            ? IncrementalJsonObjectParser.from("")
            : IncrementalJsonObjectParser.from(newArgsText, part.args);
        const newArgs = parser.currentArgs;

        const updatedPart = { ...part, argsText: newArgsText, args: newArgs };
        stateByPart.set(updatedPart, { parser, depth });
        return updatedPart;
      }
      case "tool-call-args-text-finish":
        if (part.state !== "partial-call") return part;

        return keepParser(part, {
          ...part,
          args: stateByPart.get(part)?.parser.finalArgs ?? part.args,
          state: "call",
          status:
            part.status.type === "running"
              ? { type: "running", isArgsComplete: true }
              : part.status,
        });
      case "tool-call-approval":
        return keepParser(part, { ...part, approval: chunk.approval });
      case "result":
        return keepParser(part, applyResult(part, chunk, warnOnce));
      case "part-finish":
        if (part.isPreliminary) return part;

        return keepParser(part, {
          ...part,
          args: stateByPart.get(part)?.parser.finalArgs ?? part.args,
          status: { type: "complete", reason: "unknown" },
        });
    }
  };
};

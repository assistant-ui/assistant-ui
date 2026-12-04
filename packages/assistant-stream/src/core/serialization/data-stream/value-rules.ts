import type { AssistantStreamChunk } from "../../AssistantStreamChunk";
import { DataStreamStreamChunkType } from "./chunk-types";

type ValueRule = (value: unknown) => boolean;
type ValueFields = Record<string, unknown>;

const isString = (value: unknown) => typeof value === "string";
const isArray = (value: unknown) => Array.isArray(value);
const isObject = (value: unknown): value is ValueFields =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const optional = (check: (value: unknown) => boolean) => (value: unknown) =>
  value === undefined || value === null || check(value);
const isBoolean = (value: unknown) => typeof value === "boolean";
const present = (value: unknown) => value !== undefined;
const objectWith = (
  fields: Record<string, (value: unknown) => boolean>,
): ValueRule => {
  const entries = Object.entries(fields);
  return (value) =>
    isObject(value) && entries.every(([key, check]) => check(value[key]));
};
const unchecked = () => true;
const isPath = (value: unknown) =>
  Array.isArray(value) && value.every(isString);
const isStateOperation = (value: unknown) =>
  isObject(value) &&
  isPath(value["path"]) &&
  (value["type"] === "set"
    ? present(value["value"])
    : value["type"] === "append-text" && isString(value["value"]));

const FINISH_REASONS: ReadonlySet<unknown> = new Set([
  "stop",
  "length",
  "content-filter",
  "tool-calls",
  "error",
  "other",
  "unknown",
]);

export const readFinishFields = (value: {
  finishReason: unknown;
  usage?: unknown;
}) => ({
  finishReason: (FINISH_REASONS.has(value.finishReason)
    ? value.finishReason
    : "other") as Extract<
    AssistantStreamChunk,
    { type: "message-finish" }
  >["finishReason"],
  usage: isObject(value.usage)
    ? (value.usage as Extract<
        AssistantStreamChunk,
        { type: "message-finish" }
      >["usage"])
    : { inputTokens: 0, outputTokens: 0 },
});

export const VALUE_RULES: Record<DataStreamStreamChunkType, ValueRule> = {
  [DataStreamStreamChunkType.TextDelta]: isString,
  [DataStreamStreamChunkType.Data]: isArray,
  // readErrorValue turns any payload into an error chunk, so a malformed
  // error frame still surfaces as an error instead of being dropped.
  [DataStreamStreamChunkType.Error]: unchecked,
  [DataStreamStreamChunkType.Annotation]: isArray,
  [DataStreamStreamChunkType.ToolCall]: objectWith({
    toolCallId: isString,
    toolName: isString,
    args: optional((value) => typeof value === "object"),
  }),
  [DataStreamStreamChunkType.ToolCallResult]: objectWith({
    toolCallId: isString,
    isError: optional(isBoolean),
    isPreliminary: optional(isBoolean),
    modelContent: optional(isArray),
  }),
  [DataStreamStreamChunkType.StartToolCall]: objectWith({
    toolCallId: isString,
    toolName: isString,
    providerExecuted: optional(isBoolean),
    parentId: optional(isString),
  }),
  [DataStreamStreamChunkType.ToolCallArgsTextDelta]: objectWith({
    toolCallId: isString,
    argsTextDelta: isString,
    isFinal: optional(isBoolean),
  }),
  [DataStreamStreamChunkType.FinishMessage]: objectWith({
    finishReason: isString,
    usage: optional(isObject),
  }),
  [DataStreamStreamChunkType.FinishStep]: objectWith({
    finishReason: isString,
    usage: optional(isObject),
    isContinued: optional(isBoolean),
  }),
  [DataStreamStreamChunkType.StartStep]: objectWith({
    messageId: isString,
  }),
  [DataStreamStreamChunkType.ReasoningDelta]: isString,
  [DataStreamStreamChunkType.Source]: objectWith({
    parentId: optional(isString),
  }),
  [DataStreamStreamChunkType.RedactedReasoning]: unchecked,
  [DataStreamStreamChunkType.ReasoningSignature]: unchecked,
  [DataStreamStreamChunkType.File]: objectWith({
    data: isString,
    mimeType: isString,
    parentId: optional(isString),
  }),
  [DataStreamStreamChunkType.AuiUpdateStateOperations]: (value) =>
    Array.isArray(value) && value.every(isStateOperation),
  [DataStreamStreamChunkType.AuiTextDelta]: objectWith({
    textDelta: isString,
    parentId: isString,
  }),
  [DataStreamStreamChunkType.AuiReasoningDelta]: objectWith({
    reasoningDelta: isString,
    parentId: isString,
  }),
  [DataStreamStreamChunkType.AuiDataPart]: objectWith({
    name: isString,
    data: present,
    parentId: optional(isString),
  }),
  [DataStreamStreamChunkType.AuiReasoningPartStart]: objectWith({
    unstable_summary: optional(isString),
    parentId: optional(isString),
  }),
  [DataStreamStreamChunkType.AuiToolCallApproval]: objectWith({
    toolCallId: isString,
    approval: objectWith({
      id: isString,
      approved: (value) => value === undefined || isBoolean(value),
    }),
  }),
};

const ERROR_SEVERITIES: ReadonlySet<unknown> = new Set([
  "critical",
  "warning",
  "info",
]);

export const readErrorValue = (
  value: unknown,
): Extract<AssistantStreamChunk, { type: "error" }> => {
  if (typeof value === "string")
    return { type: "error", path: [], error: value };
  if (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "string"
  ) {
    const code = "code" in value ? value.code : undefined;
    const severity = "severity" in value ? value.severity : undefined;
    return {
      type: "error",
      path: [],
      error: value.error,
      ...(typeof code === "string" ? { code } : {}),
      ...(ERROR_SEVERITIES.has(severity)
        ? { severity: severity as "critical" | "warning" | "info" }
        : {}),
    };
  }
  return { type: "error", path: [], error: JSON.stringify(value) ?? "" };
};

import type {
  ReadonlyJSONObject,
  ReadonlyJSONValue,
} from "../../../utils/json/json-value";
import type { GorpStreamOperation } from "../../gorp/types";
import type { ToolModelContentPart } from "../../tool/tool-types";
import type { ToolCallApproval } from "../../utils/types";

export type DataStreamChunk = {
  [K in DataStreamStreamChunkType]: {
    type: K;
    value: DataStreamStreamChunkValue[K];
  };
}[DataStreamStreamChunkType];

type LanguageModelV1FinishReason =
  | "stop"
  | "length"
  | "content-filter"
  | "tool-calls"
  | "error"
  | "other"
  | "unknown";

type LanguageModelV1Usage = {
  inputTokens: number;
  outputTokens: number;
};

/**
 * The data frame value that carries a `step-reset`. Decoders that predate it
 * read it as ordinary data, so the format gains the reset without a new frame
 * type.
 */
export const STEP_RESET_MARKER = { type: "aui-step-reset" } as const;

export const DataStreamStreamChunkType = {
  TextDelta: "0",
  Data: "2",
  Error: "3",
  Annotation: "8",
  ToolCall: "9",
  ToolCallResult: "a",
  StartToolCall: "b",
  ToolCallArgsTextDelta: "c",
  FinishMessage: "d",
  FinishStep: "e",
  StartStep: "f",
  ReasoningDelta: "g",
  Source: "h",
  RedactedReasoning: "i",
  ReasoningSignature: "j",
  File: "k",

  AuiUpdateStateOperations: "aui-state",
  AuiTextDelta: "aui-text-delta",
  AuiReasoningDelta: "aui-reasoning-delta",
  AuiDataPart: "aui-data",
  AuiReasoningPartStart: "aui-reasoning-part-start",
  AuiToolCallApproval: "aui-tool-call-approval",
} as const;
export type DataStreamStreamChunkType =
  (typeof DataStreamStreamChunkType)[keyof typeof DataStreamStreamChunkType];
type DataStreamStreamChunkValue = {
  [DataStreamStreamChunkType.TextDelta]: string;
  [DataStreamStreamChunkType.Data]: ReadonlyJSONValue[];
  [DataStreamStreamChunkType.Annotation]: ReadonlyJSONValue[];
  [DataStreamStreamChunkType.ToolCall]: {
    toolCallId: string;
    toolName: string;
    args: ReadonlyJSONObject;
  };
  [DataStreamStreamChunkType.StartToolCall]: {
    toolCallId: string;
    toolName: string;
    providerExecuted?: boolean;
    parentId?: string;
  };
  [DataStreamStreamChunkType.ToolCallArgsTextDelta]: {
    toolCallId: string;
    argsTextDelta: string;
    isFinal?: boolean;
  };
  [DataStreamStreamChunkType.ToolCallResult]: {
    toolCallId: string;
    result: ReadonlyJSONValue;

    // aui-extensions
    artifact?: ReadonlyJSONValue | undefined;
    isError?: boolean;
    isPreliminary?: boolean;
    modelContent?: readonly ToolModelContentPart[];
    messages?: ReadonlyJSONValue;
  };
  [DataStreamStreamChunkType.Error]:
    | string
    | {
        error: string;
        code?: string;
        severity?: "critical" | "warning" | "info";
      };
  [DataStreamStreamChunkType.FinishStep]: {
    finishReason: LanguageModelV1FinishReason;
    usage: LanguageModelV1Usage;
    isContinued: boolean;
  };
  [DataStreamStreamChunkType.FinishMessage]: {
    finishReason: LanguageModelV1FinishReason;
    usage: LanguageModelV1Usage;
  };
  [DataStreamStreamChunkType.StartStep]: {
    messageId: string;
  };
  [DataStreamStreamChunkType.ReasoningDelta]: string;
  [DataStreamStreamChunkType.Source]:
    | {
        sourceType: "url";
        id: string;
        url: string;
        title?: string;
        parentId?: string;
      }
    | {
        sourceType: "document";
        id: string;
        title: string;
        mediaType: string;
        filename?: string;
        parentId?: string;
      };
  [DataStreamStreamChunkType.RedactedReasoning]: { data: string };
  [DataStreamStreamChunkType.ReasoningSignature]: { signature: string };
  [DataStreamStreamChunkType.File]: {
    data: string;
    mimeType: string;
    parentId?: string;
  };

  // aui-extensions
  [DataStreamStreamChunkType.AuiUpdateStateOperations]: GorpStreamOperation[];
  [DataStreamStreamChunkType.AuiTextDelta]: {
    textDelta: string;
    parentId: string;
  };
  [DataStreamStreamChunkType.AuiReasoningDelta]: {
    reasoningDelta: string;
    parentId: string;
  };
  [DataStreamStreamChunkType.AuiReasoningPartStart]: {
    /** @deprecated Experimental since 2026-08-07. Not scheduled for removal; the API may change in any release. */
    unstable_summary?: string;
    parentId?: string;
  };
  [DataStreamStreamChunkType.AuiDataPart]: {
    name: string;
    data: ReadonlyJSONValue;
    parentId?: string;
  };
  [DataStreamStreamChunkType.AuiToolCallApproval]: {
    toolCallId: string;
    approval: ToolCallApproval;
  };
};

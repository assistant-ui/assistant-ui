import type { ContentPart, RunAgentParameters } from "@ag-ui/client";
import {
  generateId,
  type ThreadMessageLike as CoreThreadMessageLike,
} from "@assistant-ui/core";
import { type Tool, toToolsJSONSchema } from "assistant-stream";
import type { ReadonlyJSONObject } from "assistant-stream/utils";
import {
  parseMcpToolCallResult,
  readMcpAppResourceUri,
  toolContentText,
} from "../mcp-tool-result";
import {
  extractText,
  toContentPart,
  isToolContentParts,
} from "./conversion-content";
import {
  toAgUiWireMetadata,
  agUiWireMessageId,
  withAgUiMessageMetadata,
  withAgUiPartMessageMetadata,
  readAgUiPartMessageMetadata,
  readAgUiToolCallEncryptedValues,
  withAgUiToolCallEncryptedValues,
} from "./conversion-metadata";
import {
  type NormalizedThreadMessageLike,
  type AgUiToolCall,
  type AgUiMessage,
  isObject,
  getString,
} from "./conversion-shared";

type CoreToolCallPart = Extract<
  Exclude<CoreThreadMessageLike["content"], string>[number],
  { type: "tool-call" }
>;

export type ToolCallPart = Omit<CoreToolCallPart, "result" | "isError"> & {
  result?: unknown;
  isError?: boolean | undefined;
  /** @deprecated Experimental since 2026-03-08. Not scheduled for removal; the API may change in any release. */
  unstable_toolMessageId?: string;
};

export const getToolCallId = (record: Record<string, unknown>) =>
  getString(record, "toolCallId") ?? getString(record, "tool_call_id");

function parseJSONText(value: string): unknown {
  if (!value) return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

export function normalizeToolCall(part: ToolCallPart): {
  id: string;
  call: AgUiToolCall;
} {
  const id = part.toolCallId ?? generateId();
  const argsText =
    typeof part.argsText === "string"
      ? part.argsText
      : JSON.stringify(part.args ?? {});
  const { encryptedValue } = readAgUiToolCallEncryptedValues(
    part.providerMetadata,
  );

  return {
    id,
    call: {
      id,
      type: "function",
      function: {
        name: part.toolName ?? "tool",
        arguments: argsText,
      },
      ...(encryptedValue !== undefined ? { encryptedValue } : {}),
    },
  };
}

export const isExportableNestedToolCall = (part: {
  readonly toolCallId?: unknown;
}) =>
  typeof part.toolCallId === "string" && !part.toolCallId.startsWith("a2ui:");

function toToolCallPart(value: unknown): ToolCallPart | null {
  if (!isObject(value)) return null;
  const rawFunction = isObject(value.function) ? value.function : null;
  const toolCallId = getString(value, "toolCallId") ?? getString(value, "id");
  const toolName =
    getString(value, "toolName") ??
    getString(value, "name") ??
    (rawFunction ? getString(rawFunction, "name") : undefined) ??
    "tool";
  const argsText =
    getString(value, "argsText") ??
    getString(value, "arguments") ??
    (rawFunction ? getString(rawFunction, "arguments") : undefined);

  const parsedArgs =
    typeof argsText === "string" ? parseJSONText(argsText) : undefined;
  const args =
    isObject(parsedArgs) && !Array.isArray(parsedArgs)
      ? (parsedArgs as ReadonlyJSONObject)
      : isObject(value.args) && !Array.isArray(value.args)
        ? (value.args as ReadonlyJSONObject)
        : undefined;
  const providerMetadata = withAgUiToolCallEncryptedValues(undefined, {
    encryptedValue: getString(value, "encryptedValue"),
  });
  const part: ToolCallPart = {
    type: "tool-call",
    ...(toolCallId !== undefined ? { toolCallId } : {}),
    toolName,
    argsText: argsText ?? JSON.stringify(args ?? {}),
    ...(args !== undefined ? { args } : {}),
    ...(providerMetadata ? { providerMetadata } : {}),
  };

  if (value.type === "tool-call") {
    const result = value.result;
    const isError = value.isError;
    if (result !== undefined) part.result = result;
    if (typeof isError === "boolean") part.isError = isError;
  }

  return part;
}

export function extractAssistantToolCalls(
  message: Record<string, unknown>,
): ToolCallPart[] {
  const parts: ToolCallPart[] = [];
  const seenToolCallIds = new Set<string>();
  const pushPart = (part: ToolCallPart | null) => {
    if (!part) return;
    const id = part.toolCallId ?? generateId();
    if (seenToolCallIds.has(id)) return;
    seenToolCallIds.add(id);
    parts.push({
      ...part,
      toolCallId: id,
    });
  };

  const content = message.content;
  if (Array.isArray(content)) {
    for (const part of content) {
      if (isObject(part) && part.type === "tool-call") {
        pushPart(toToolCallPart(part));
      }
    }
  }

  const toolCalls = Array.isArray(message.toolCalls)
    ? message.toolCalls
    : Array.isArray(message.tool_calls)
      ? message.tool_calls
      : [];
  for (const call of toolCalls) {
    pushPart(toToolCallPart(call));
  }

  return parts;
}

export function applyToolResult(
  rawMessage: Record<string, unknown>,
  converted: CoreThreadMessageLike[],
): void {
  const toolCallId = getToolCallId(rawMessage) ?? `tool-${generateId()}`;
  const toolMessageId = getString(rawMessage, "id");
  const modelContent = Array.isArray(rawMessage.content)
    ? toolContentText(rawMessage.content as ContentPart[])
    : extractText(rawMessage.content);
  const mcpResult = parseMcpToolCallResult(
    rawMessage,
    Array.isArray(rawMessage.content)
      ? (rawMessage.content as ContentPart[])
      : modelContent,
  );
  const toolModelContent = mcpResult
    ? [{ type: "text" as const, text: modelContent }]
    : undefined;
  const result =
    mcpResult ??
    (Array.isArray(rawMessage.content)
      ? rawMessage.content
      : rawMessage.result !== undefined
        ? rawMessage.result
        : typeof rawMessage.content === "string"
          ? parseJSONText(rawMessage.content)
          : rawMessage.content);
  const isError =
    typeof rawMessage.error === "string" ||
    rawMessage.isError === true ||
    rawMessage.status === "error"
      ? true
      : rawMessage.isError === false
        ? false
        : undefined;
  const mcpAppUri = readMcpAppResourceUri(mcpResult?._meta);
  const mcpApp =
    mcpAppUri !== undefined ? { resourceUri: mcpAppUri } : undefined;
  const messageMetadata = toAgUiWireMetadata(rawMessage.metadata);
  const resultEncryptedValue = getString(rawMessage, "encryptedValue");
  const providerMetadataOf = (part: ToolCallPart | undefined) => {
    const providerMetadata = withAgUiToolCallEncryptedValues(
      part?.providerMetadata,
      { resultEncryptedValue },
    );
    return messageMetadata
      ? withAgUiPartMessageMetadata(providerMetadata, messageMetadata)
      : (providerMetadata ?? {});
  };

  for (
    let messageIndex = converted.length - 1;
    messageIndex >= 0;
    messageIndex--
  ) {
    const message = converted[messageIndex];
    if (
      !message ||
      message.role !== "assistant" ||
      !Array.isArray(message.content)
    )
      continue;

    for (
      let partIndex = message.content.length - 1;
      partIndex >= 0;
      partIndex--
    ) {
      const part = message.content[partIndex];
      if (!isObject(part) || part.type !== "tool-call") continue;
      if (getString(part, "toolCallId") !== toolCallId) continue;

      const { modelContent: _modelContent, ...partWithoutModelContent } =
        part as ToolCallPart;
      const updatedPart: ToolCallPart = {
        ...(Array.isArray(rawMessage.content) && !mcpResult
          ? partWithoutModelContent
          : (part as ToolCallPart)),
        result,
        ...(toolModelContent ? { modelContent: toolModelContent } : {}),
        ...(isError !== undefined ? { isError } : {}),
        ...(toolMessageId !== undefined
          ? { unstable_toolMessageId: toolMessageId }
          : {}),
        ...(mcpApp ? { mcp: { app: mcpApp } } : {}),
        ...(messageMetadata || resultEncryptedValue !== undefined
          ? { providerMetadata: providerMetadataOf(part as ToolCallPart) }
          : {}),
      };
      const updatedContent = message.content.map((contentPart, index) =>
        index === partIndex ? updatedPart : contentPart,
      );
      converted[messageIndex] = { ...message, content: updatedContent };
      return;
    }
  }

  const id = toolMessageId ?? toolCallId;
  const toolName =
    getString(rawMessage, "name") ??
    getString(rawMessage, "toolName") ??
    "tool";
  converted.push({
    id: `${id}:assistant`,
    role: "assistant",
    content: [
      {
        type: "tool-call",
        toolCallId,
        toolName,
        args: {},
        argsText: "{}",
        result,
        ...(toolModelContent ? { modelContent: toolModelContent } : {}),
        ...(isError !== undefined ? { isError } : {}),
        ...(toolMessageId !== undefined
          ? { unstable_toolMessageId: toolMessageId }
          : {}),
        ...(mcpApp ? { mcp: { app: mcpApp } } : {}),
        ...(messageMetadata || resultEncryptedValue !== undefined
          ? { providerMetadata: providerMetadataOf(undefined) }
          : {}),
      },
    ],
  });
}

export function emitToolResult(
  toolCallId: string,
  part: ToolCallPart,
  converted: AgUiMessage[],
): void {
  if (part.result === undefined) return;

  let resultContent: string | ContentPart[];
  if (part.modelContent?.some((content) => content.type === "file")) {
    resultContent = part.modelContent.flatMap((content) => {
      const contentPart = toContentPart(
        content,
        content.type === "file" ? content.mediaType : undefined,
      );
      return contentPart ? [contentPart] : [];
    });
  } else if (part.modelContent !== undefined) {
    resultContent = extractText(part.modelContent);
  } else if (isToolContentParts(part.result)) {
    resultContent = part.result;
  } else if (typeof part.result === "string") {
    resultContent = part.result;
  } else {
    resultContent = JSON.stringify(part.result);
  }
  const messageMetadata = readAgUiPartMessageMetadata(part.providerMetadata);
  const { resultEncryptedValue } = readAgUiToolCallEncryptedValues(
    part.providerMetadata,
  );

  converted.push({
    id: part.unstable_toolMessageId ?? `${toolCallId}:tool`,
    role: "tool",
    content: resultContent,
    toolCallId,
    ...(part.isError
      ? {
          error: Array.isArray(resultContent)
            ? toolContentText(resultContent)
            : resultContent,
        }
      : {}),
    ...(resultEncryptedValue !== undefined
      ? { encryptedValue: resultEncryptedValue }
      : {}),
    ...(messageMetadata ? { metadata: messageMetadata } : {}),
  });
}

export function convertToolMessage(
  message: NormalizedThreadMessageLike,
  converted: AgUiMessage[],
): void {
  const content = isToolContentParts(message.content)
    ? message.content
    : extractText(message.content);
  const toolCallId = message.toolCallId ?? generateId();

  converted.push({
    id: agUiWireMessageId(message),
    role: "tool",
    content,
    toolCallId,
    ...(typeof message.error === "string" ? { error: message.error } : {}),
    ...withAgUiMessageMetadata(message.metadata),
  });
}

type AgUiTool = NonNullable<RunAgentParameters["tools"]>[number];

export function toAgUiTools(
  tools: Record<string, Tool> | undefined,
): AgUiTool[] {
  if (!tools) return [];

  const toolsSchema = toToolsJSONSchema(tools);
  return Object.entries(toolsSchema).map(([name, tool]) => ({
    name,
    description: tool.description ?? "",
    parameters: tool.parameters,
  }));
}

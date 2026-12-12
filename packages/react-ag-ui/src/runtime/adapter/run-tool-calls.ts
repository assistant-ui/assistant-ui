import type { ToolModelContentPart } from "@assistant-ui/core";
import type { ContentPart } from "@ag-ui/client";
import { IncrementalJsonObjectParser } from "assistant-stream/utils";
import { readMcpAppResourceUri, toolContentText } from "../mcp-tool-result";
import {
  partKey,
  ROOT_SCOPE,
  type MessageBuffer,
  type PartOrderEntry,
} from "./run-message-buffer";

export type ToolCallState = {
  toolCallId: string;
  toolCallName: string;
  argsText: string;
  argsTextScanner?: JSONContainerScanner | undefined;
  // Incremental parse of argsText while the container is still streaming, so
  // tool UIs can render from partial arguments (#10784). Seeded only for
  // calls the stream builds up from an empty argsText; the scanner stays the
  // authority on validity and completion, and the close path still does one
  // exact JSON.parse.
  argsParser?: IncrementalJsonObjectParser | undefined;
  parsedArgs: Record<string, unknown> | undefined;
  result: unknown;
  isError: boolean | undefined;
  parentMessageId?: string;
  toolMessageId?: string;
  mcpAppResourceUri?: string;
  mcpAppServerId?: string;
  artifact?: unknown;
  modelContent?: ToolModelContentPart[];
  resultMetadata?: Record<string, unknown>;
  // REASONING_ENCRYPTED_VALUE for the call (subtype tool-call) and for its
  // result's tool message (subtype message), echoed back on export.
  encryptedValue?: string;
  resultEncryptedValue?: string;
  snapshotResultApplied: boolean;
  subagentRunId?: string;
};

type JSONContainerScanner = {
  state: "pending" | "open" | "complete" | "invalid";
  stack: ("{" | "[")[];
  inString: boolean;
  escaped: boolean;
};

const createJSONContainerScanner = (): JSONContainerScanner => ({
  state: "pending",
  stack: [],
  inString: false,
  escaped: false,
});

const isJSONWhitespace = (char: string): boolean =>
  char === " " || char === "\t" || char === "\n" || char === "\r";

const scanJSONContainerDelta = (
  scanner: JSONContainerScanner,
  delta: string,
): boolean => {
  let completed = false;

  for (const char of delta) {
    if (scanner.state === "invalid") continue;
    if (scanner.state === "complete") {
      if (isJSONWhitespace(char)) continue;
      scanner.state = "invalid";
      continue;
    }
    if (scanner.state === "pending") {
      if (isJSONWhitespace(char)) continue;
      if (char !== "{" && char !== "[") {
        scanner.state = "invalid";
        continue;
      }
      scanner.state = "open";
      scanner.stack.push(char);
      continue;
    }
    if (scanner.inString) {
      if (scanner.escaped) {
        scanner.escaped = false;
      } else if (char === "\\") {
        scanner.escaped = true;
      } else if (char === '"') {
        scanner.inString = false;
      }
      continue;
    }
    if (char === '"') {
      scanner.inString = true;
      continue;
    }
    if (char === "{" || char === "[") {
      scanner.stack.push(char);
      continue;
    }
    if (char === "}" || char === "]") {
      const expected = char === "}" ? "{" : "[";
      if (scanner.stack.pop() !== expected) {
        scanner.state = "invalid";
        continue;
      }
      if (scanner.stack.length === 0) {
        scanner.state = "complete";
        completed = true;
      }
    }
  }

  return completed && scanner.state === "complete";
};

export const isPlainObject = (
  value: unknown,
): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

export function tryParseJSON(value: string): unknown {
  if (!value) return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

export function applySnapshotToolArgs(entry: ToolCallState, args: string) {
  entry.argsText = args;
  entry.argsTextScanner = createJSONContainerScanner();
  scanJSONContainerDelta(entry.argsTextScanner, args);
  const parsed = tryParseJSON(args);
  entry.parsedArgs = isPlainObject(parsed) ? parsed : undefined;
}

export function startToolCall(
  buffer: MessageBuffer,
  scope: string,
  id: string | undefined,
  name?: string,
  parentMessageId?: string,
) {
  if (!id) return;
  // A new tool call acts as a boundary: any anonymous text that arrives
  // after it should be a new part, not appended to the pre-tool text —
  // scoped, so a subagent's tool call doesn't break the root run's text
  // and vice versa.
  buffer.activeTextMessageIdByScope.delete(scope);
  if (
    !buffer.partOrder.some(
      (part) => part.kind === "tool-call" && part.toolCallId === id,
    )
  ) {
    // Tool insertion can precede existing reasoning in display order.
    if (scope === ROOT_SCOPE) {
      buffer.lastReasoningBeforeToolCall = buffer.partOrder.findLast(
        (part) => part.kind === "reasoning" && part.subagentRunId === undefined,
      );
    }
    insertToolPart(buffer, scope, id, parentMessageId);
  }
  const state: ToolCallState = {
    toolCallId: id,
    toolCallName: name ?? "tool",
    argsText: "",
    parsedArgs: undefined,
    result: undefined,
    isError: undefined,
    snapshotResultApplied: false,
  };
  if (parentMessageId) {
    state.parentMessageId = parentMessageId;
  }
  if (scope !== ROOT_SCOPE) {
    state.subagentRunId = scope;
  }
  buffer.nestingMemo = undefined;
  buffer.toolCalls.set(id, state);
}

// The message and tool-call channels are unordered on the wire, so anchor a
// tool call under its parentMessageId text part instead of appending it.
function insertToolPart(
  buffer: MessageBuffer,
  scope: string,
  id: string,
  parentMessageId?: string,
) {
  const entry = { kind: "tool-call", toolCallId: id } as const;
  if (parentMessageId) {
    const parentKey = partKey(scope, parentMessageId);
    const parentIndex = buffer.partOrder.findIndex(
      (part) => part.kind === "text" && part.key === parentKey,
    );
    if (parentIndex !== -1) {
      // A sibling call of the same parent already placed sets the slot, so
      // calls of one step stay together whatever streamed between them.
      const isSibling = (part: PartOrderEntry | undefined) => {
        if (part?.kind !== "tool-call") return false;
        const call = buffer.toolCalls.get(part.toolCallId);
        return (
          call?.parentMessageId === parentMessageId &&
          (call.subagentRunId ?? ROOT_SCOPE) === scope
        );
      };
      const lastSibling = buffer.partOrder.findLastIndex(isSibling);
      let insertAt = Math.max(parentIndex, lastSibling) + 1;
      while (insertAt < buffer.partOrder.length) {
        const part = buffer.partOrder[insertAt];
        // Reasoning the step streamed between its prose and its calls stays
        // ahead of them: a step replays reasoning before its calls, and a
        // call ahead of it would read as the end of the step.
        if (
          isSibling(part) ||
          (part?.kind === "reasoning" &&
            part.subagentRunId === undefined &&
            scope === ROOT_SCOPE &&
            lastSibling === -1)
        ) {
          insertAt += 1;
          continue;
        }
        break;
      }
      buffer.partOrder.splice(insertAt, 0, entry);
      // Hidden blocks anchor on partOrder indices; one that arrived after
      // the slot the call slid into still sits after the call.
      for (const anchors of [
        buffer.hiddenBlockAnchors,
        buffer.hiddenSignatureAnchors,
      ]) {
        for (const [id, anchor] of anchors)
          if (anchor > insertAt) anchors.set(id, anchor + 1);
      }
      return;
    }
  }
  buffer.partOrder.push(entry);
}

export function appendToolArgs(
  buffer: MessageBuffer,
  id: string | undefined,
  delta: string,
) {
  const entry = id ? buffer.toolCalls.get(id) : undefined;
  if (!entry) return;
  if (!entry.argsTextScanner) {
    entry.argsTextScanner = createJSONContainerScanner();
    if (entry.argsText === "") {
      entry.argsParser = IncrementalJsonObjectParser.from();
    }
  }
  entry.argsText += delta;
  const shouldParse = scanJSONContainerDelta(entry.argsTextScanner, delta);
  if (!shouldParse) {
    if (entry.argsTextScanner.state === "invalid") {
      entry.parsedArgs = undefined;
      return;
    }
    // The container already closed: the close path published exact args.
    if (entry.argsTextScanner.state === "complete") return;
    // Still streaming a well-formed container: publish the args parsed so
    // far so tool UIs can render partial arguments instead of an empty
    // object until the closing brace arrives (#10784).
    if (entry.argsParser) {
      entry.argsParser = entry.argsParser.append(delta);
      entry.parsedArgs = entry.argsParser.currentArgs as
        | Record<string, unknown>
        | undefined;
    }
    return;
  }
  entry.argsParser = undefined;
  try {
    const parsed = JSON.parse(entry.argsText);
    if (parsed && typeof parsed === "object") {
      entry.parsedArgs = parsed as Record<string, unknown>;
    } else {
      entry.parsedArgs = undefined;
    }
  } catch {
    entry.parsedArgs = undefined;
  }
}

export function finishToolCall(
  buffer: MessageBuffer,
  scope: string,
  id: string,
  content: string | ContentPart[],
  isError?: boolean,
  toolMessageId?: string,
  mcpResult?: Record<string, unknown>,
  metadata?: Record<string, unknown>,
) {
  if (!id) return;
  const modelText = toolContentText(content);
  let entry = buffer.toolCalls.get(id);
  if (!entry) {
    entry = {
      toolCallId: id,
      toolCallName: "tool",
      argsText: "",
      parsedArgs: undefined,
      result: undefined,
      isError: undefined,
      snapshotResultApplied: false,
      ...(scope !== ROOT_SCOPE ? { subagentRunId: scope } : {}),
    };
    buffer.nestingMemo = undefined;
    buffer.toolCalls.set(id, entry);
  }
  if (
    !buffer.partOrder.some(
      (part) => part.kind === "tool-call" && part.toolCallId === id,
    )
  ) {
    buffer.partOrder.push({ kind: "tool-call", toolCallId: id });
  }
  if (mcpResult !== undefined && !entry.snapshotResultApplied) {
    entry.result = mcpResult;
    entry.modelContent = [{ type: "text", text: modelText }];
    entry.snapshotResultApplied = true;
    entry.isError = isError;
    if (entry.mcpAppResourceUri === undefined) {
      const uri = readMcpAppResourceUri(mcpResult._meta);
      if (uri !== undefined) entry.mcpAppResourceUri = uri;
    }
  } else if (entry.snapshotResultApplied) {
    if (entry.modelContent === undefined) {
      entry.modelContent = [{ type: "text", text: modelText }];
    }
    if (entry.isError === undefined) {
      entry.isError = isError;
    }
  } else {
    entry.result = Array.isArray(content) ? content : tryParseJSON(content);
    if (Array.isArray(content)) {
      delete entry.modelContent;
    }
    entry.isError = isError;
  }
  if (toolMessageId) {
    entry.toolMessageId = toolMessageId;
  }
  if (metadata !== undefined) {
    entry.resultMetadata = { ...entry.resultMetadata, ...metadata };
  }
  buffer.lastResolvedToolCallIdByScope.set(scope, id);
}

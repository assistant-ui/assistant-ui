import { generateId } from "@assistant-ui/core";
import { isRecord } from "@assistant-ui/core/internal";
import type { MessageStatus, ToolModelContentPart } from "@assistant-ui/core";
import type {
  AdkEvent,
  AdkEventPart,
  AdkMessage,
  AdkMessageContentPart,
  AdkToolCall,
  AdkToolConfirmation,
  AdkAuthRequest,
  AdkMessageMetadata,
} from "./types";
import type { ReadonlyJSONObject } from "assistant-stream/utils";
import { normalizeAdkPart } from "./normalizeAdkPart";
import { projectAdkToolApprovals } from "./adkToolApproval";
import { isAdkFunctionError } from "./toAdkFunctionResponse";
import { ADK_MESSAGE_ID_METADATA_KEY } from "./messageIdMetadataKey";

type InProgressMessage = AdkMessage & { type: "ai" };

/**
 * A session load replays the stored events through a fresh accumulator, so message ids come from the values those events carry. ADK stores only the final event of a streamed response, and adk-js gives each partial chunk its own event id.
 *
 * An assistant message takes its invocation id with an :ai suffix, then :ai1, :ai2, and so on, skipping ids the accumulator already holds from earlier runs. Without an invocation id it uses the event id in the same namespace. A human message keeps the non-empty string in the user event's assistant_ui_message_id custom metadata, falling back to the event id. A tool message keeps its event id and part index. A message with no source id keeps a generated id.
 */
const toolMessageId = (event: AdkEvent, partIndex: number): string =>
  event.id ? `${event.id}:${partIndex}` : generateId();

const aiMessageId = (event: AdkEvent, ordinal: number): string => {
  const sourceId = event.invocationId ?? event.id;
  return sourceId
    ? `${sourceId}:ai${ordinal === 0 ? "" : ordinal}`
    : generateId();
};

const ADK_REQUEST_CONFIRMATION = "adk_request_confirmation";
const ADK_REQUEST_CREDENTIAL = "adk_request_credential";

/**
 * Checks if an event is a final response using the same logic as ADK's
 * `isFinalResponse()`.
 */
export const isFinalResponse = (event: AdkEvent): boolean => {
  if (
    event.actions?.skipSummarization ||
    (event.longRunningToolIds && event.longRunningToolIds.length > 0)
  ) {
    return true;
  }

  const parts = event.content?.parts;
  return (
    !event.partial &&
    Array.isArray(parts) &&
    parts.length > 0 &&
    !parts.some((part) => part.functionCall || part.functionResponse) &&
    !parts[parts.length - 1]?.codeExecutionResult
  );
};

const CONTENT_FILTER_REASONS = new Set([
  "SAFETY",
  "RECITATION",
  "BLOCKLIST",
  "PROHIBITED_CONTENT",
  "SPII",
  "LANGUAGE",
  "IMAGE_SAFETY",
  "IMAGE_RECITATION",
  "IMAGE_OTHER",
  "IMAGE_PROHIBITED_CONTENT",
]);

const ERROR_REASONS = new Set([
  "MALFORMED_FUNCTION_CALL",
  "UNEXPECTED_TOOL_CALL",
]);

export const isErrorFinishReason = (finishReason: string | undefined) =>
  finishReason !== undefined && ERROR_REASONS.has(finishReason);

const finishReasonToStatus = (
  finishReason: string | undefined,
): MessageStatus => {
  if (finishReason === "MAX_TOKENS") {
    return { type: "incomplete", reason: "length" };
  }
  if (finishReason && CONTENT_FILTER_REASONS.has(finishReason)) {
    return {
      type: "incomplete",
      reason: "content-filter",
      error: `Content filtered: ${finishReason}`,
    };
  }
  if (isErrorFinishReason(finishReason)) {
    return {
      type: "incomplete",
      reason: "error",
      error: `LLM error: ${finishReason}`,
    };
  }
  return { type: "complete", reason: "stop" };
};

// Both ADK aggregators close a truncated or filtered stream with the finish
// reason repeated as its error code; that is the finish, not a failure.
export const isFinishReasonErrorEvent = (event: AdkEvent) => {
  if (!event.content?.parts?.length || event.errorCode !== event.finishReason)
    return false;
  const status = finishReasonToStatus(event.finishReason);
  return status.type === "incomplete" && status.reason !== "error";
};

const mediaToContentPart = ({
  inlineData,
  fileData,
}: Record<string, unknown>): AdkMessageContentPart | undefined => {
  if (isRecord(inlineData)) {
    const { mimeType, data, displayName } = inlineData;
    if (typeof mimeType !== "string" || typeof data !== "string") return;
    return mimeType.startsWith("image/")
      ? {
          type: "image",
          mimeType,
          data,
          ...(typeof displayName === "string" && { filename: displayName }),
        }
      : {
          type: "file",
          mimeType,
          data,
          ...(typeof displayName === "string" && { filename: displayName }),
        };
  }
  if (!isRecord(fileData)) return;
  const { fileUri, mimeType, displayName } = fileData;
  if (typeof fileUri !== "string") return;
  return typeof mimeType !== "string" || mimeType.startsWith("image/")
    ? {
        type: "image_url",
        url: fileUri,
        ...(typeof displayName === "string" && { filename: displayName }),
      }
    : {
        type: "file_url",
        url: fileUri,
        mimeType,
        ...(typeof displayName === "string" && { filename: displayName }),
      };
};

const toContentPart = (
  part: AdkEventPart,
): AdkMessageContentPart | undefined => {
  if (part.text != null) {
    return { type: part.thought ? "reasoning" : "text", text: part.text };
  }
  if (part.functionCall || part.functionResponse) return;
  if (part.executableCode) {
    return {
      type: "code",
      code: part.executableCode.code,
      language: part.executableCode.language ?? "python",
    };
  }
  if (part.codeExecutionResult) {
    return {
      type: "code_result",
      output: part.codeExecutionResult.output,
      outcome: part.codeExecutionResult.outcome ?? "OUTCOME_OK",
    };
  }
  return mediaToContentPart(part);
};

const getToolModelContent = (
  response: NonNullable<AdkEventPart["functionResponse"]>,
): ToolModelContentPart[] | undefined => {
  if (!Array.isArray(response.parts)) return;
  const files = response.parts.flatMap<ToolModelContentPart>((part) => {
    if (!isRecord(part)) return [];
    const { inlineData, fileData } = normalizeAdkPart(part);
    const media = inlineData ?? fileData;
    if (!isRecord(media)) return [];
    const mediaType =
      media.mimeType ??
      (media === fileData ? "application/octet-stream" : undefined);
    if (typeof mediaType !== "string") return [];
    const data = media.data ?? media.fileUri;
    if (typeof data !== "string") return [];
    return [
      {
        type: "file",
        data,
        mediaType,
        ...(typeof media.displayName === "string" && {
          filename: media.displayName,
        }),
      },
    ];
  });
  return files.length > 0
    ? [{ type: "text", text: JSON.stringify(response.response) }, ...files]
    : undefined;
};

// ── Snake_case normalization ──

export const getAdkInvocationId = (event: Record<string, unknown>) =>
  "invocationId" in event ? event.invocationId : event.invocation_id;

const normalizeEventPart = (raw: unknown) => {
  if (!isRecord(raw)) return [];
  const part = normalizeAdkPart(raw);
  for (const fn of [part.functionCall, part.functionResponse]) {
    if (
      fn != null &&
      (!isRecord(fn) || typeof fn.name !== "string" || !fn.name)
    )
      return [];
  }
  const call = part.functionCall;
  if (isRecord(call) && call.args != null && !isRecord(call.args)) return [];
  return [part];
};

export const normalizeAdkEvent = (event: AdkEvent): AdkEvent => {
  const e = event as Record<string, unknown>;
  const result: Record<string, unknown> = { ...e };
  if ("error_code" in e && !("errorCode" in e)) result.errorCode = e.error_code;
  if ("error_message" in e && !("errorMessage" in e))
    result.errorMessage = e.error_message;
  if ("long_running_tool_ids" in e && !("longRunningToolIds" in e))
    result.longRunningToolIds = e.long_running_tool_ids;
  if ("turn_complete" in e && !("turnComplete" in e))
    result.turnComplete = e.turn_complete;
  if ("finish_reason" in e && !("finishReason" in e))
    result.finishReason = e.finish_reason;
  if ("invocation_id" in e) result.invocationId = getAdkInvocationId(e);
  if ("custom_metadata" in e && !("customMetadata" in e))
    result.customMetadata = e.custom_metadata;
  if ("grounding_metadata" in e && !("groundingMetadata" in e))
    result.groundingMetadata = e.grounding_metadata;
  if ("citation_metadata" in e && !("citationMetadata" in e))
    result.citationMetadata = e.citation_metadata;
  if ("usage_metadata" in e && !("usageMetadata" in e))
    result.usageMetadata = e.usage_metadata;

  if (isRecord(result.actions)) {
    const a = result.actions;
    const na: Record<string, unknown> = { ...a };
    if (
      "rewind_before_invocation_id" in a &&
      !("rewindBeforeInvocationId" in a)
    )
      na.rewindBeforeInvocationId = a.rewind_before_invocation_id;
    if ("state_delta" in a && !("stateDelta" in a))
      na.stateDelta = a.state_delta;
    if ("artifact_delta" in a && !("artifactDelta" in a))
      na.artifactDelta = a.artifact_delta;
    if ("transfer_to_agent" in a && !("transferToAgent" in a))
      na.transferToAgent = a.transfer_to_agent;
    if ("skip_summarization" in a && !("skipSummarization" in a))
      na.skipSummarization = a.skip_summarization;
    if ("requested_auth_configs" in a && !("requestedAuthConfigs" in a))
      na.requestedAuthConfigs = a.requested_auth_configs;
    if (
      "requested_tool_confirmations" in a &&
      !("requestedToolConfirmations" in a)
    )
      na.requestedToolConfirmations = a.requested_tool_confirmations;
    result.actions = na;
  }

  if (isRecord(result.content) && result.content.parts != null) {
    const { parts } = result.content;
    result.content = {
      ...result.content,
      parts: Array.isArray(parts) ? parts.flatMap(normalizeEventPart) : [],
    };
  }

  return result as AdkEvent;
};

// ── Accumulator ──

export class AdkEventAccumulator {
  private messagesMap = new Map<string, AdkMessage>();
  /** Parallel sub-agents interleave their events, so each branch streams into its own open message. */
  private openMessageIds = new Map<string, string>();
  private currentBranch = "";
  private accumulatedStateDelta: Record<string, unknown> = Object.create(null);
  private accumulatedArtifactDelta: Record<string, number> =
    Object.create(null);
  private lastAgentInfo: {
    name?: string | undefined;
    branch?: string | undefined;
  } = {};
  private lastTransferToAgent: string | undefined;
  private pendingLongRunningToolIds = new Set<string>();
  private escalated = false;
  private messageMetadataMap = new Map<string, AdkMessageMetadata>();
  private aiMessageOrdinals = new Map<string, number>();
  constructor(
    initialMessages?: AdkMessage[],
    initialLongRunningToolIds?: readonly string[],
  ) {
    if (initialMessages) {
      for (const msg of initialMessages) {
        this.messagesMap.set(msg.id, msg);
      }
    }
    if (initialLongRunningToolIds) {
      this.pendingLongRunningToolIds = new Set(initialLongRunningToolIds);
    }
  }

  private get currentMessageId(): string | null {
    return this.openMessageIds.get(this.currentBranch) ?? null;
  }

  private set currentMessageId(id: string | null) {
    if (id === null) this.openMessageIds.delete(this.currentBranch);
    else this.openMessageIds.set(this.currentBranch, id);
  }

  processEvent(rawEvent: AdkEvent): AdkMessage[] {
    const event = normalizeAdkEvent(rawEvent);

    // An event naming neither an author nor a branch continues the last one.
    if (event.author != null || event.branch != null) {
      this.currentBranch = event.branch ?? "";
    }

    // Accumulate state delta
    if (event.actions?.stateDelta) {
      Object.assign(this.accumulatedStateDelta, event.actions.stateDelta);
    }

    // Accumulate artifact delta
    if (event.actions?.artifactDelta) {
      Object.assign(this.accumulatedArtifactDelta, event.actions.artifactDelta);
    }

    // Track escalation
    if (event.actions?.escalate) {
      this.escalated = true;
    }

    // Track agent transfer
    if (event.actions?.transferToAgent) {
      this.lastTransferToAgent = event.actions.transferToAgent;
    }

    // Track long-running tool IDs. Accumulate across events so that multiple
    // HITL interrupts emitted in the same turn are all tracked — a
    // single-event replacement would drop earlier ids.
    if (event.longRunningToolIds?.length) {
      for (const id of event.longRunningToolIds) {
        this.pendingLongRunningToolIds.add(id);
      }
    }

    // Track agent info
    if (event.author && event.author !== "user") {
      this.lastAgentInfo = {
        name: event.author ?? undefined,
        branch: event.branch ?? undefined,
      };
    }

    // Handle interrupted events
    if (event.interrupted) {
      if (this.currentMessageId) {
        const msg = this.messagesMap.get(this.currentMessageId);
        if (msg && msg.type === "ai" && !msg.status) {
          const updated: InProgressMessage = {
            ...msg,
            content: [...this.getContentArray(msg)],
            status: { type: "incomplete", reason: "cancelled" },
          };
          this.messagesMap.set(updated.id, updated);
        }
      }
      this.finalizeCurrentMessage();
      return this.getMessages();
    }

    const errorText =
      event.errorCode || event.errorMessage
        ? (event.errorMessage ?? event.errorCode ?? "Unknown error")
        : undefined;
    const parts = event.content?.parts;

    if (errorText !== undefined && !parts?.length) {
      this.finalizeCurrentMessage();
      this.setErrorStatus(this.getOrCreateAiMessage(event), errorText);
      this.finalizeCurrentMessage();
      return this.getMessages();
    }

    if (!parts?.length) {
      this.trackMessageMetadata(event);
      // A turn can end without repeating the streamed text. Metadata alone
      // must leave the current message open for the next chunk.
      if (event.turnComplete) {
        this.applyFinalStatus(event);
        this.finalizeCurrentMessage();
      }
      return this.getMessages();
    }

    // User-authored events → create human message, not AI.
    // Without this, user events fall through to processPart →
    // getOrCreateAiMessage, producing type:"ai" messages that
    // convertAdkMessage maps to role:"assistant".
    if (event.author === "user") {
      this.openMessageIds.clear();
      const humanParts: AdkMessageContentPart[] = [];
      const toolMessages: AdkMessage[] = [];
      for (const [index, part] of parts.entries()) {
        if (part.text != null && !part.thought) {
          humanParts.push({ type: "text", text: part.text });
        } else if (part.inlineData || part.fileData) {
          const mediaPart = mediaToContentPart(part);
          if (mediaPart) humanParts.push(mediaPart);
        } else if (part.functionResponse?.id) {
          // ADK records tool confirmation and other client-supplied tool
          // results as user-authored function responses, and its request
          // confirmation processors search user events for them. Dropping
          // them here would replay a settled gate as pending. A response
          // carrying no id answers no call: core drops it as an orphan, and
          // keeping it would let it settle the batch it was grouped into.
          toolMessages.push({
            id: toolMessageId(event, index),
            type: "tool",
            tool_call_id: part.functionResponse.id,
            name: part.functionResponse.name,
            content: JSON.stringify(part.functionResponse.response),
            modelContent: getToolModelContent(part.functionResponse),
            status: isAdkFunctionError(part.functionResponse.response)
              ? "error"
              : "success",
          });
          // Only a user-authored response settles a long-running call; the response ADK authors for one is the tool's interim result.
          this.pendingLongRunningToolIds.delete(part.functionResponse.id);
        }
      }
      // The replies answer the preceding assistant turn, so they are emitted
      // before any user content in the same event. A human message between the
      // tool call and its reply splits them into separate converted messages,
      // orphaning the reply and leaving its gate unsettled.
      for (const toolMsg of toolMessages) {
        this.messagesMap.set(toolMsg.id, toolMsg);
      }
      if (humanParts.length > 0) {
        const messageId = event.customMetadata?.[ADK_MESSAGE_ID_METADATA_KEY];
        const id =
          typeof messageId === "string" && messageId.length > 0
            ? messageId
            : (event.id ?? generateId());
        const first = humanParts[0];
        const content: string | AdkMessageContentPart[] =
          humanParts.length === 1 && first?.type === "text"
            ? first.text
            : humanParts;
        this.messagesMap.set(id, { id, type: "human", content });
      }
      return this.getMessages();
    }

    // If author changed, finalize previous message
    if (this.currentMessageId && event.author && event.author !== "user") {
      const current = this.messagesMap.get(this.currentMessageId);
      if (current && current.type === "ai" && current.author !== event.author) {
        this.finalizeCurrentMessage();
      }
    }

    if (!event.partial && this.currentMessageId) {
      const current = this.messagesMap.get(this.currentMessageId);
      if (current?.type === "ai") {
        const repeatedTypes = new Set<AdkMessageContentPart["type"]>();
        for (const part of parts) {
          if (part.functionResponse) break;
          const contentPart = toContentPart(part);
          if (contentPart) repeatedTypes.add(contentPart.type);
        }
        // A final response repeats its streamed parts, but tool-only and non-progressive media events can omit earlier text.
        this.messagesMap.set(current.id, {
          ...current,
          content: this.getContentArray(current).filter(
            (part) => !repeatedTypes.has(part.type),
          ),
        });
      }
    }
    let lastAiMessageId: string | null = null;
    for (const [index, part] of parts.entries()) {
      this.processPart(part, event, index);
      if (this.currentMessageId) lastAiMessageId = this.currentMessageId;
    }

    // Track per-message metadata (grounding, citation, usage)
    this.trackMessageMetadata(event);

    // An error event that carries content is the final response it cut off, so its parts settle the streamed message like any final response.
    if (errorText !== undefined) {
      const target =
        lastAiMessageId !== null
          ? this.messagesMap.get(lastAiMessageId)
          : undefined;
      const message =
        target?.type === "ai" ? target : this.getOrCreateAiMessage(event);
      if (isFinishReasonErrorEvent(event)) {
        this.setMessageStatus(
          message,
          finishReasonToStatus(event.finishReason),
        );
      } else {
        this.setErrorStatus(message, errorText);
      }
      this.finalizeCurrentMessage();
      return this.getMessages();
    }

    const final = isFinalResponse(event);
    if (final) this.applyFinalStatus(event);
    if (!event.partial || final) this.finalizeCurrentMessage();

    return this.getMessages();
  }

  private applyFinalStatus(event: AdkEvent): void {
    if (!this.currentMessageId) return;
    const msg = this.messagesMap.get(this.currentMessageId);
    // Leave pending tool calls to auto-status (requires-action).
    if (event.longRunningToolIds?.length && !event.actions?.skipSummarization)
      return;
    if (msg?.type !== "ai" || msg.status) return;
    const status = finishReasonToStatus(event.finishReason);
    // Joined messages take the status of the last one, so a completed branch
    // must not settle the reply while an earlier message is still open. Without
    // a status the reply falls back to the run's own state.
    const [earliestOpenId] = this.openMessageIds.values();
    if (status.type === "complete" && earliestOpenId !== msg.id) return;
    this.setMessageStatus(msg, status);
  }

  private processPart(
    part: AdkEventPart,
    event: AdkEvent,
    partIndex: number,
  ): void {
    const contentPart = toContentPart(part);
    if (contentPart) {
      const msg = this.getOrCreateAiMessage(event);
      this.appendContent(msg, contentPart, event.partial === true);
      return;
    }

    // Function call — skip partial events (args may be incomplete)
    if (part.functionCall) {
      if (event.partial) return;
      const msg = this.getOrCreateAiMessage(event);
      const toolCall: AdkToolCall = {
        id: part.functionCall.id ?? generateId(),
        name: part.functionCall.name,
        args: (part.functionCall.args ?? {}) as ReadonlyJSONObject,
        argsText: JSON.stringify(part.functionCall.args ?? {}),
      };
      const existing = [...(msg.tool_calls ?? [])];
      const idx = existing.findIndex((tc) => tc.id === toolCall.id);
      if (idx >= 0) {
        existing[idx] = toolCall;
      } else {
        existing.push(toolCall);
      }
      const updated: InProgressMessage = {
        ...msg,
        content: [...this.getContentArray(msg)],
        tool_calls: existing,
      };
      this.messagesMap.set(updated.id, updated);
      return;
    }

    // Function response → tool message
    if (part.functionResponse) {
      this.finalizeCurrentMessage();
      const toolMsg: AdkMessage = {
        id: toolMessageId(event, partIndex),
        type: "tool",
        tool_call_id: part.functionResponse.id ?? "",
        name: part.functionResponse.name,
        content: JSON.stringify(part.functionResponse.response),
        modelContent: getToolModelContent(part.functionResponse),
        status: isAdkFunctionError(part.functionResponse.response)
          ? "error"
          : "success",
      };
      this.messagesMap.set(toolMsg.id, toolMsg);
      return;
    }
  }

  private trackMessageMetadata(event: AdkEvent): void {
    if (
      !this.currentMessageId ||
      (!event.groundingMetadata &&
        !event.citationMetadata &&
        !event.usageMetadata)
    )
      return;

    const existing = this.messageMetadataMap.get(this.currentMessageId) ?? {};
    const updated: AdkMessageMetadata = { ...existing };
    if (event.groundingMetadata)
      updated.groundingMetadata = event.groundingMetadata;
    if (event.citationMetadata)
      updated.citationMetadata = event.citationMetadata;
    if (event.usageMetadata) updated.usageMetadata = event.usageMetadata;
    this.messageMetadataMap.set(this.currentMessageId, updated);
  }

  private getContentArray(msg: AdkMessage): AdkMessageContentPart[] {
    return Array.isArray(msg.content)
      ? (msg.content as AdkMessageContentPart[])
      : [];
  }

  private getOrCreateAiMessage(event: AdkEvent): InProgressMessage {
    if (this.currentMessageId) {
      const existing = this.messagesMap.get(this.currentMessageId);
      if (existing && existing.type === "ai") {
        return existing;
      }
    }

    const key = event.invocationId
      ? `invocation:${event.invocationId}`
      : `event:${event.id ?? ""}`;
    let ordinal = this.aiMessageOrdinals.get(key) ?? 0;
    let id = aiMessageId(event, ordinal);
    while (this.messagesMap.has(id)) {
      id = aiMessageId(event, ++ordinal);
    }
    this.aiMessageOrdinals.set(key, ordinal + 1);
    const msg: InProgressMessage = {
      id,
      type: "ai",
      content: [] as AdkMessageContentPart[],
      ...(event.author != null && { author: event.author }),
      ...(event.branch != null && { branch: event.branch }),
    };
    this.messagesMap.set(id, msg);
    this.currentMessageId = id;
    return msg;
  }

  private appendContent(
    msg: InProgressMessage,
    part: AdkMessageContentPart,
    partial: boolean,
  ): void {
    const content = [...this.getContentArray(msg)];
    const last = content.at(-1);
    if (
      partial &&
      (part.type === "text" || part.type === "reasoning") &&
      last?.type === part.type
    ) {
      content[content.length - 1] = { ...part, text: last.text + part.text };
    } else {
      content.push(part);
    }
    this.messagesMap.set(msg.id, { ...msg, content });
  }

  private setErrorStatus(msg: InProgressMessage, error: string): void {
    this.setMessageStatus(msg, { type: "incomplete", reason: "error", error });
  }

  private setMessageStatus(
    msg: InProgressMessage,
    status: MessageStatus,
  ): void {
    this.messagesMap.set(msg.id, {
      ...msg,
      content: [...this.getContentArray(msg)],
      status,
    });
  }

  private finalizeCurrentMessage(): void {
    this.currentMessageId = null;
  }

  // ADK resumes a confirmation or credential request only on a reply that quotes its synthetic call's id, so those calls are the whole record; requestedToolConfirmations and requestedAuthConfigs key the gated call instead, which no reply answers.
  private getRequestCalls(name: string): AdkToolCall[] {
    const calls = new Map<string, AdkToolCall>();
    for (const msg of this.messagesMap.values()) {
      if (msg.type !== "ai") continue;
      for (const call of msg.tool_calls ?? []) {
        if (!isRecord(call)) continue;
        if (call.name === name && !calls.has(call.id)) calls.set(call.id, call);
      }
    }
    return [...calls.values()];
  }

  getMessages(): AdkMessage[] {
    return [...this.messagesMap.values()];
  }

  getStateDelta(): Record<string, unknown> {
    return { ...this.accumulatedStateDelta };
  }

  getArtifactDelta(): Record<string, number> {
    return { ...this.accumulatedArtifactDelta };
  }

  getAgentInfo(): { name?: string | undefined; branch?: string | undefined } {
    return { ...this.lastAgentInfo };
  }

  getLastTransferToAgent(): string | undefined {
    return this.lastTransferToAgent;
  }

  getLongRunningToolIds(): string[] {
    return [...this.pendingLongRunningToolIds];
  }

  getToolConfirmations(): AdkToolConfirmation[] {
    const { approvals } = projectAdkToolApprovals(this.getMessages());
    return this.getRequestCalls(ADK_REQUEST_CONFIRMATION)
      .filter(({ id }) => approvals.get(id)?.approved === undefined)
      .map(({ id, args = {} }) => {
        const original = (args.originalFunctionCall ??
          args.original_function_call) as Record<string, unknown> | undefined;
        const confirmation = (args.toolConfirmation ??
          args.tool_confirmation) as Record<string, unknown> | undefined;
        return {
          toolCallId: id,
          toolName: (original?.name as string) ?? "",
          args: (original?.args as Record<string, unknown>) ?? {},
          hint: (confirmation?.hint as string) ?? "",
          confirmed: false,
          payload: confirmation?.payload,
        };
      });
  }

  getAuthRequests(): AdkAuthRequest[] {
    const answered = new Set<string>();
    for (const msg of this.messagesMap.values()) {
      if (msg.type === "tool") answered.add(msg.tool_call_id);
    }
    return this.getRequestCalls(ADK_REQUEST_CREDENTIAL)
      .filter(({ id }) => !answered.has(id))
      .map(({ id, args = {} }) => ({
        toolCallId: id,
        authConfig: args.auth_config ?? args.authConfig,
      }));
  }

  isEscalated(): boolean {
    return this.escalated;
  }

  getMessageMetadata(): Map<string, AdkMessageMetadata> {
    return new Map(this.messageMetadataMap);
  }
}

/** @internal A function, since the class is exported and a method would be public API. */
export const hasOpenAdkReply = (accumulator: AdkEventAccumulator): boolean =>
  accumulator["openMessageIds"].size > 0;

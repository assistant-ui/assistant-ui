import type {
  AssistantMessage,
  Message,
  OpenCodeProjectedThreadMessage,
  OpenCodeServerMessage,
  OpenCodeThreadState,
  Part,
  PendingUserMessage,
  ThreadUserMessagePart,
} from "./types";
import {
  ExportedMessageRepository,
  type MessageTiming,
  type ThreadMessage,
  type ToolModelContentPart,
} from "@assistant-ui/react";
import {
  normalizeMediaType,
  parseDataUrl,
  resolveFileMediaType,
  resolveImageMediaType,
  shallowArrayEqual,
} from "@assistant-ui/core/internal";
import {
  projectOpenCodePermissionApproval,
  projectResolvedOpenCodePermissionApproval,
} from "./openCodePermissionApproval";
import {
  isProjectableOpenCodeQuestion,
  projectAnsweredOpenCodeQuestionApproval,
  projectOpenCodeQuestionApproval,
  projectRejectedOpenCodeQuestionApproval,
} from "./openCodeQuestionApproval";
import { getOpenCodeTaskSessionId } from "./openCodeTaskSession";

type ProjectedContentPart = Exclude<
  OpenCodeProjectedThreadMessage["content"],
  string
>[number];

const isAssistantMessage = (
  message: Message | undefined,
): message is AssistantMessage => {
  return message?.role === "assistant";
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null;
};

const projectPartTiming = (value: unknown, includeEnd = true) => {
  if (!isRecord(value) || !Number.isFinite(value.start)) return undefined;
  return {
    startedAt: value.start as number,
    ...(includeEnd && Number.isFinite(value.end)
      ? { completedAt: value.end as number }
      : {}),
  };
};

const getProjectedCreatedAt = (message: OpenCodeProjectedThreadMessage) => {
  return message.createdAt instanceof Date
    ? message.createdAt.getTime()
    : Date.now();
};

const compareProjectedMessages = (
  left: OpenCodeProjectedThreadMessage,
  right: OpenCodeProjectedThreadMessage,
) => {
  const leftTime = getProjectedCreatedAt(left);
  const rightTime = getProjectedCreatedAt(right);
  if (leftTime !== rightTime) return leftTime - rightTime;
  return left.id?.localeCompare(right.id ?? "") ?? 0;
};

const mergeProjectedMessages = (
  serverMessages: readonly OpenCodeProjectedThreadMessage[],
  pendingMessages: readonly OpenCodeProjectedThreadMessage[],
) => {
  const merged: OpenCodeProjectedThreadMessage[] = [];
  let serverIndex = 0;
  let pendingIndex = 0;

  while (
    serverIndex < serverMessages.length &&
    pendingIndex < pendingMessages.length
  ) {
    const serverMessage = serverMessages[serverIndex]!;
    const pendingMessage = pendingMessages[pendingIndex]!;

    if (compareProjectedMessages(serverMessage, pendingMessage) <= 0) {
      merged.push(serverMessage);
      serverIndex += 1;
    } else {
      merged.push(pendingMessage);
      pendingIndex += 1;
    }
  }

  return [
    ...merged,
    ...serverMessages.slice(serverIndex),
    ...pendingMessages.slice(pendingIndex),
  ];
};

const mapToolState = (
  state:
    | {
        status?: string;
        input?: unknown;
        output?: unknown;
        error?: unknown;
      }
    | null
    | undefined,
) => {
  const args = isRecord(state?.input) ? state.input : {};
  const argsText = JSON.stringify(args);

  if (state?.status === "completed") {
    return {
      args,
      argsText,
      result: state.output,
      isError: false,
    };
  }

  if (state?.status === "error") {
    return {
      args,
      argsText,
      result: state.error,
      isError: true,
    };
  }

  return {
    args,
    argsText,
    result: undefined,
    isError: false,
  };
};

const getPartToolCallId = (part: Part) => {
  if (part.type !== "tool") return undefined;
  return typeof part.callID === "string" ? part.callID : undefined;
};

/**
 * The model provider picks call ids and may hand out the same one again in a
 * later assistant message of the session, so a call id identifies the call a
 * request is for only when paired with the message the request names.
 */
const getToolCallKey = (messageId: string, callId: string) =>
  JSON.stringify([messageId, callId]);

const getRequestToolCallKey = (request: {
  readonly tool?:
    | { readonly messageID: string; readonly callID: string }
    | undefined;
}) =>
  request.tool?.callID
    ? getToolCallKey(request.tool.messageID, request.tool.callID)
    : undefined;

type PermissionState = OpenCodeThreadState["interactions"]["permissions"];
type PendingPermission = PermissionState["pending"][string];
type ResolvedPermission = PermissionState["resolved"][string];

type PermissionIndex = {
  pendingByToolCall: ReadonlyMap<string, PendingPermission>;
  resolvedByToolCall: ReadonlyMap<string, ResolvedPermission>;
};

const permissionIndexCache = new WeakMap<PermissionState, PermissionIndex>();

const getPermissionIndex = (state: OpenCodeThreadState): PermissionIndex => {
  const permissions = state.interactions.permissions;
  const cached = permissionIndexCache.get(permissions);
  if (cached) return cached;

  const pendingByToolCall = new Map<string, PendingPermission>();
  for (const request of Object.values(permissions.pending)) {
    const key = getRequestToolCallKey(request);
    if (key) pendingByToolCall.set(key, request);
  }

  const resolvedByToolCall = new Map<string, ResolvedPermission>();
  for (const entry of Object.values(permissions.resolved)) {
    const key = getRequestToolCallKey(entry.request);
    if (key) resolvedByToolCall.set(key, entry);
  }

  const index: PermissionIndex = { pendingByToolCall, resolvedByToolCall };
  permissionIndexCache.set(permissions, index);
  return index;
};

type QuestionState = OpenCodeThreadState["interactions"]["questions"];
type PendingQuestion = QuestionState["pending"][string];
type AnsweredQuestion = QuestionState["answered"][string];
type RejectedQuestion = QuestionState["rejected"][string];

type QuestionIndex = {
  pendingByToolCall: ReadonlyMap<string, PendingQuestion>;
  answeredByToolCall: ReadonlyMap<string, AnsweredQuestion>;
  rejectedByToolCall: ReadonlyMap<string, RejectedQuestion>;
};

const questionIndexCache = new WeakMap<QuestionState, QuestionIndex>();

const getQuestionIndex = (state: OpenCodeThreadState): QuestionIndex => {
  const questions = state.interactions.questions;
  const cached = questionIndexCache.get(questions);
  if (cached) return cached;

  const pendingByToolCall = new Map<string, PendingQuestion>();
  for (const request of Object.values(questions.pending)) {
    const key = getRequestToolCallKey(request);
    if (key && isProjectableOpenCodeQuestion(request))
      pendingByToolCall.set(key, request);
  }

  const answeredByToolCall = new Map<string, AnsweredQuestion>();
  for (const entry of Object.values(questions.answered)) {
    const key = getRequestToolCallKey(entry.request);
    if (key && isProjectableOpenCodeQuestion(entry.request))
      answeredByToolCall.set(key, entry);
  }

  const rejectedByToolCall = new Map<string, RejectedQuestion>();
  for (const entry of Object.values(questions.rejected)) {
    const key = getRequestToolCallKey(entry.request);
    if (key && isProjectableOpenCodeQuestion(entry.request))
      rejectedByToolCall.set(key, entry);
  }

  const index: QuestionIndex = {
    pendingByToolCall,
    answeredByToolCall,
    rejectedByToolCall,
  };
  questionIndexCache.set(questions, index);
  return index;
};

const childMessagesCache = new WeakMap<
  OpenCodeThreadState,
  readonly ThreadMessage[]
>();

const getChildMessages = (
  childState: OpenCodeThreadState,
): readonly ThreadMessage[] => {
  const cached = childMessagesCache.get(childState);
  if (cached) return cached;

  const messages = projectOpenCodeThreadRepository(childState).messages.map(
    ({ message }) => message,
  );
  childMessagesCache.set(childState, messages);
  return messages;
};

const getPendingPermissionForToolCall = (
  state: OpenCodeThreadState,
  toolCallKey: string,
) => getPermissionIndex(state).pendingByToolCall.get(toolCallKey);

const getResolvedPermissionForToolCall = (
  state: OpenCodeThreadState,
  toolCallKey: string,
) => getPermissionIndex(state).resolvedByToolCall.get(toolCallKey);

const hasPendingInteractionForToolCall = (
  state: OpenCodeThreadState,
  messageId: string,
  toolCallId: string | undefined,
) => {
  if (!toolCallId) return false;

  const toolCallKey = getToolCallKey(messageId, toolCallId);
  if (getPermissionIndex(state).pendingByToolCall.has(toolCallKey)) {
    return true;
  }

  return getQuestionIndex(state).pendingByToolCall.has(toolCallKey);
};

const hasPendingInteractionForMessage = (
  state: OpenCodeThreadState,
  message: OpenCodeServerMessage,
) => {
  for (const part of message.parts) {
    if (
      hasPendingInteractionForToolCall(
        state,
        part.messageID,
        getPartToolCallId(part),
      )
    ) {
      return true;
    }
  }

  return false;
};

const makeDataPart = (
  id: string,
  name: string,
  data: Record<string, unknown>,
  parentId?: string,
) => ({
  type: "data" as const,
  id,
  name,
  data,
  ...(parentId ? { parentId } : {}),
});

const makeUnsupportedPart = (part: Part, parentId?: string) =>
  makeDataPart(
    part.id,
    "opencode-unsupported-part",
    {
      type: (part as { type?: string }).type ?? "unknown",
      part,
    },
    parentId,
  );

const sanitizeReasoningText = (text: string | undefined) =>
  (text ?? "")
    .replaceAll("[REDACTED]", "")
    .replaceAll("\\r\\n", "\n")
    .replaceAll("\\n", "\n")
    .replaceAll("\\t", "\t")
    .trim();

export const convertFilePart = (part: Extract<Part, { type: "file" }>) => {
  const mimeType = part.mime ?? "application/octet-stream";
  if (mimeType.startsWith("image/")) {
    return {
      type: "image" as const,
      id: part.id,
      image: part.url ?? "",
      ...(part.filename ? { filename: part.filename } : {}),
    };
  }

  return {
    type: "file" as const,
    id: part.id,
    filename: part.filename ?? "file",
    data: part.url ?? "",
    mimeType,
  };
};

type CompletedToolState = Extract<
  Extract<Part, { type: "tool" }>["state"],
  { status: "completed" }
>;

const toolModelContentCache = new WeakMap<
  CompletedToolState,
  ToolModelContentPart[]
>();

const getToolModelContent = (
  state: CompletedToolState,
): ToolModelContentPart[] => {
  const cached = toolModelContentCache.get(state);
  if (cached) return cached;

  // Nothing checks the server's payload against the SDK types at run time, so
  // an entry lacking a string url is skipped like any unreadable attachment.
  const attachments = Array.isArray(state.attachments) ? state.attachments : [];
  const modelContent: ToolModelContentPart[] = [
    { type: "text", text: state.output },
    ...attachments.flatMap((attachment) => {
      if (typeof attachment?.url !== "string") return [];
      const parsed = parseDataUrl(
        attachment.url,
        normalizeMediaType(attachment.mime),
      );
      if (!parsed) return [];
      return [
        {
          type: "file" as const,
          data: parsed.data,
          mediaType: parsed.mimeType,
          ...(attachment.filename !== undefined
            ? { filename: attachment.filename }
            : {}),
        },
      ];
    }),
  ];
  toolModelContentCache.set(state, modelContent);
  return modelContent;
};

const projectAssistantContent = (
  state: OpenCodeThreadState,
  message: OpenCodeServerMessage,
): ProjectedContentPart[] => {
  const content: ProjectedContentPart[] = [];
  const stepStack: string[] = [];

  const currentStepId = () => stepStack[stepStack.length - 1];

  for (const [index, part] of message.parts.entries()) {
    switch (part.type) {
      case "text":
        content.push({
          type: "text",
          id: part.id,
          text: part.text ?? "",
        });
        break;

      case "reasoning":
        {
          const text = sanitizeReasoningText(part.text);
          if (!text) break;
          const timing = projectPartTiming(part.time);
          content.push({
            type: "reasoning",
            id: part.id,
            text,
            ...(timing ? { timing } : {}),
            ...(currentStepId() ? { parentId: currentStepId() } : {}),
          });
        }
        break;

      case "file":
        content.push(convertFilePart(part));
        break;

      case "tool": {
        const toolState = mapToolState(part.state);
        const timing = projectPartTiming(
          isRecord(part.state) && "time" in part.state
            ? part.state.time
            : undefined,
          part.state?.status === "completed" || part.state?.status === "error",
        );
        const toolCallId = part.callID ?? part.id ?? `tool-${index}`;
        const childSessionId = getOpenCodeTaskSessionId(part);
        const childState = childSessionId
          ? state.childSessionsById[childSessionId]
          : undefined;
        const childMessages =
          childState?.loadState.type === "ready"
            ? getChildMessages(childState)
            : undefined;
        const toolCallKey = getToolCallKey(part.messageID, toolCallId);
        const permission = getPendingPermissionForToolCall(state, toolCallKey);
        const resolvedPermission = permission
          ? undefined
          : getResolvedPermissionForToolCall(state, toolCallKey);
        const questions =
          permission || resolvedPermission
            ? undefined
            : getQuestionIndex(state);
        const question = questions?.pendingByToolCall.get(toolCallKey);
        const answeredQuestion = question
          ? undefined
          : questions?.answeredByToolCall.get(toolCallKey);
        const rejectedQuestion =
          question || answeredQuestion
            ? undefined
            : questions?.rejectedByToolCall.get(toolCallKey);
        content.push({
          type: "tool-call",
          toolCallId,
          toolName: part.tool ?? "tool",
          args: toolState.args as never,
          argsText: toolState.argsText,
          ...(timing ? { timing } : {}),
          ...(toolState.result !== undefined
            ? { result: toolState.result }
            : {}),
          ...(toolState.isError ? { isError: true } : {}),
          ...(part.state?.status === "completed" &&
          part.state.attachments?.length
            ? { modelContent: getToolModelContent(part.state) }
            : {}),
          ...(part.state?.status !== "pending" && part.state?.metadata
            ? { artifact: part.state.metadata }
            : {}),
          ...(childMessages !== undefined ? { messages: childMessages } : {}),
          ...(permission
            ? { approval: projectOpenCodePermissionApproval(permission) }
            : resolvedPermission
              ? {
                  approval:
                    projectResolvedOpenCodePermissionApproval(
                      resolvedPermission,
                    ),
                }
              : question
                ? { approval: projectOpenCodeQuestionApproval(question) }
                : answeredQuestion
                  ? {
                      approval:
                        projectAnsweredOpenCodeQuestionApproval(
                          answeredQuestion,
                        ),
                    }
                  : rejectedQuestion
                    ? {
                        approval:
                          projectRejectedOpenCodeQuestionApproval(
                            rejectedQuestion,
                          ),
                      }
                    : {}),
          ...(currentStepId() ? { parentId: currentStepId() } : {}),
        });
        break;
      }

      case "step-start": {
        const nestedParentId = currentStepId();
        const stepId =
          ("id" in part && typeof part.id === "string" ? part.id : undefined) ??
          `step-${index}`;
        stepStack.push(stepId);
        content.push(
          makeDataPart(
            part.id,
            "opencode-step-start",
            {
              id: stepId,
              depth: stepStack.length - 1,
              snapshot:
                "snapshot" in part && typeof part.snapshot === "string"
                  ? part.snapshot
                  : undefined,
            },
            nestedParentId,
          ),
        );
        break;
      }

      case "step-finish": {
        const stepId =
          stepStack.pop() ??
          ("id" in part && typeof part.id === "string" ? part.id : undefined) ??
          `step-finish-${index}`;
        content.push(
          makeDataPart(part.id, "opencode-step-finish", {
            id: stepId,
            reason: "reason" in part ? part.reason : undefined,
            cost: "cost" in part ? part.cost : undefined,
            snapshot:
              "snapshot" in part && typeof part.snapshot === "string"
                ? part.snapshot
                : undefined,
          }),
        );
        break;
      }

      case "patch":
        content.push(
          makeDataPart(
            part.id,
            "opencode-patch",
            {
              id:
                ("id" in part && typeof part.id === "string"
                  ? part.id
                  : undefined) ?? `patch-${index}`,
              hash: "hash" in part ? part.hash : undefined,
              files: Array.isArray((part as { files?: unknown[] }).files)
                ? (part as { files: unknown[] }).files.filter(
                    (file): file is string => typeof file === "string",
                  )
                : [],
              part,
            },
            currentStepId(),
          ),
        );
        break;

      case "snapshot":
        content.push(
          makeDataPart(
            part.id,
            "opencode-snapshot",
            {
              id:
                ("id" in part && typeof part.id === "string"
                  ? part.id
                  : undefined) ?? `snapshot-${index}`,
              part,
            },
            currentStepId(),
          ),
        );
        break;

      case "retry":
      case "compaction":
      case "agent":
      case "subtask":
        content.push(
          makeDataPart(
            part.id,
            `opencode-${part.type}`,
            {
              id:
                ("id" in part && typeof part.id === "string"
                  ? part.id
                  : undefined) ?? `${part.type}-${index}`,
              part,
            },
            currentStepId(),
          ),
        );
        break;

      default:
        content.push(makeUnsupportedPart(part, currentStepId()));
        break;
    }
  }

  return content;
};

type ProjectedAttachment = NonNullable<
  OpenCodeProjectedThreadMessage["attachments"]
>[number];

const splitUserParts = (
  parts: readonly ThreadUserMessagePart[],
): { content: ProjectedContentPart[]; attachments: ProjectedAttachment[] } => {
  const content: ProjectedContentPart[] = [];
  const attachments: ProjectedAttachment[] = [];
  for (const part of parts) {
    if (part.type !== "image" && part.type !== "file") {
      content.push(part as ProjectedContentPart);
      continue;
    }
    // The same ladders the outbound prompt uses, so the pending copy and the
    // reconciled server copy agree on the attachment's type and content type.
    const mediaType =
      part.type === "image"
        ? resolveImageMediaType(
            part.image,
            (part as { contentType?: string }).contentType,
          )
        : resolveFileMediaType(part);
    attachments.push({
      id: attachments.length.toString(),
      type: mediaType.startsWith("image/") ? "image" : "file",
      name: part.filename ?? "file",
      contentType: mediaType,
      status: { type: "complete" },
      content: [part],
    });
  }
  return { content, attachments };
};

const projectUserFileAttachment = (
  part: Extract<Part, { type: "file" }>,
): ProjectedAttachment => {
  const content = convertFilePart(part);
  return {
    id: part.id,
    type: content.type === "image" ? "image" : "file",
    name: part.filename ?? "file",
    contentType: part.mime ?? "application/octet-stream",
    status: { type: "complete" },
    content: [content],
  };
};

export const isUserSyntheticComment = (part: Extract<Part, { type: "text" }>) =>
  isRecord(part.metadata) &&
  isRecord(part.metadata.opencodeComment) &&
  typeof part.metadata.opencodeComment.path === "string" &&
  typeof part.metadata.opencodeComment.comment === "string";

const projectUserMessage = (
  message: OpenCodeServerMessage,
): { content: ProjectedContentPart[]; attachments: ProjectedAttachment[] } => {
  if (message.parts.length === 0) {
    return splitUserParts(message.shadowParts ?? []);
  }

  const content: ProjectedContentPart[] = [];
  const allContent: ProjectedContentPart[] = [];
  const attachments: ProjectedAttachment[] = [];
  let hasVisibleText = false;
  for (const part of message.parts) {
    if (part.type === "text") {
      const text = part.text ?? "";
      const projected = { type: "text" as const, id: part.id, text };
      allContent.push(projected);
      if (!part.synthetic || isUserSyntheticComment(part)) {
        content.push(projected);
        if (typeof text === "string" && text.trim().length > 0) {
          hasVisibleText = true;
        }
      }
    } else if (part.type === "file") {
      attachments.push(projectUserFileAttachment(part));
    }
  }
  return {
    content: hasVisibleText || attachments.length > 0 ? content : allContent,
    attachments,
  };
};

const getMessageStatus = (
  state: OpenCodeThreadState,
  message: OpenCodeServerMessage,
): OpenCodeProjectedThreadMessage["status"] => {
  if (!isAssistantMessage(message.info)) {
    return undefined;
  }

  if (hasPendingInteractionForMessage(state, message)) {
    return {
      type: "requires-action",
      reason: "tool-calls",
    };
  }

  if (message.info.error) {
    const error = message.info.error;
    if (isRecord(error) && error.name === "MessageAbortedError") {
      return {
        type: "incomplete",
        reason: "cancelled",
      };
    }
    const maybeMessage =
      isRecord(error) &&
      isRecord(error.data) &&
      typeof error.data.message === "string"
        ? error.data.message
        : undefined;
    const fallbackMessage =
      typeof error === "string"
        ? error
        : isRecord(error) && typeof error.name === "string"
          ? error.name
          : "OpenCode run failed";

    return {
      type: "incomplete",
      reason: "error",
      error: maybeMessage ?? fallbackMessage,
    };
  }

  if (!message.info.finish) {
    return {
      type: "running",
    };
  }

  return {
    type: "complete",
    reason: "stop",
  };
};

const groupServerMessages = (
  messages: readonly OpenCodeServerMessage[],
): OpenCodeServerMessage[][] => {
  const groups: OpenCodeServerMessage[][] = [];

  for (const message of messages) {
    const group = groups.at(-1);

    if (
      group?.[0]?.info?.role === "assistant" &&
      message.info?.role === "assistant"
    ) {
      group.push(message);
      continue;
    }

    groups.push([message]);
  }

  return groups;
};

const mergeServerMessages = (
  group: readonly OpenCodeServerMessage[],
): OpenCodeServerMessage => {
  const last = group.at(-1)!;
  if (group.length === 1) return last;

  return {
    id: last.id,
    info: last.info,
    parts: group.flatMap((message) => message.parts),
    shadowParts: group.some((message) => message.shadowParts)
      ? group.flatMap((message) => message.shadowParts ?? [])
      : undefined,
  };
};

const projectServerMessage = (
  state: OpenCodeThreadState,
  message: OpenCodeServerMessage,
  timing?: MessageTiming,
): OpenCodeProjectedThreadMessage | null => {
  if (!message.info) return null;

  const metadata = {
    custom: {
      opencode: {
        originalMessage: message.info,
        parts: message.parts,
      },
    },
  };

  if (message.info.role === "assistant") {
    const assistantInfo = message.info as AssistantMessage;
    return {
      id: message.info.id,
      role: "assistant",
      createdAt: new Date(message.info.time?.created ?? Date.now()),
      content: projectAssistantContent(state, message),
      status: getMessageStatus(state, message),
      metadata: {
        custom: {
          ...metadata.custom,
          modelID: assistantInfo.modelID,
          providerID: assistantInfo.providerID,
          cost: assistantInfo.cost,
          tokens: assistantInfo.tokens,
          mode: assistantInfo.mode,
        },
        ...(timing && { timing }),
      },
    };
  }

  if (message.info.role === "user") {
    const { content, attachments } = projectUserMessage(message);
    return {
      id: message.info.id,
      role: "user",
      createdAt: new Date(message.info.time?.created ?? Date.now()),
      content,
      attachments,
      metadata,
    };
  }

  return null;
};

type ProjectedGroup = {
  group: readonly OpenCodeServerMessage[];
  permissions: PermissionState;
  questions: QuestionState;
  childStates: ReadonlyMap<string, OpenCodeThreadState | undefined>;
  timing: MessageTiming | undefined;
  projected: OpenCodeProjectedThreadMessage | null;
};

// The first message stays put as a turn grows. Keying by the last would
// retain every merged prefix for as long as the thread holds its messages.
const projectedGroupCache = new WeakMap<
  OpenCodeServerMessage,
  ProjectedGroup
>();

const getChildStates = (
  state: OpenCodeThreadState,
  message: OpenCodeServerMessage,
) => {
  const childStates = new Map<string, OpenCodeThreadState | undefined>();
  for (const part of message.parts) {
    const sessionId = getOpenCodeTaskSessionId(part);
    if (sessionId)
      childStates.set(sessionId, state.childSessionsById[sessionId]);
  }
  return childStates;
};

const projectServerMessageGroup = (
  state: OpenCodeThreadState,
  group: readonly OpenCodeServerMessage[],
  messageTiming: Record<string, MessageTiming>,
  cache: typeof projectedGroupCache | undefined,
): OpenCodeProjectedThreadMessage | null => {
  const first = group[0]!;
  const { permissions, questions } = state.interactions;
  const timing = messageTiming[group.at(-1)!.id];

  const cached = cache?.get(first);
  if (
    cached &&
    shallowArrayEqual(cached.group, group) &&
    cached.permissions === permissions &&
    cached.questions === questions &&
    cached.timing === timing &&
    [...cached.childStates].every(
      ([sessionId, childState]) =>
        state.childSessionsById[sessionId] === childState,
    )
  ) {
    return cached.projected;
  }

  const message = mergeServerMessages(group);
  const projected = projectServerMessage(state, message, timing);
  cache?.set(first, {
    group,
    permissions,
    questions,
    childStates: getChildStates(state, message),
    timing,
    projected,
  });
  return projected;
};

const projectPendingMessage = (
  pending: PendingUserMessage,
): OpenCodeProjectedThreadMessage => ({
  id: `local:${pending.clientId}`,
  role: "user",
  createdAt: new Date(pending.createdAt),
  ...splitUserParts(pending.parts),
  metadata: {
    custom: {
      opencode: {
        pending: true,
        clientId: pending.clientId,
        error:
          pending.status === "failed"
            ? pending.error instanceof Error
              ? pending.error.message
              : String(pending.error ?? "Failed to send message")
            : undefined,
      },
    },
  },
});

export function projectOpenCodeThreadMessages(
  state: OpenCodeThreadState,
  messageTiming: Record<string, MessageTiming> = {},
): OpenCodeProjectedThreadMessage[] {
  return projectMessages(state, messageTiming);
}

function projectMessages(
  state: OpenCodeThreadState,
  messageTiming: Record<string, MessageTiming>,
  cache?: typeof projectedGroupCache,
): OpenCodeProjectedThreadMessage[] {
  const pending = Object.values(
    state.pendingUserMessages,
  ) as PendingUserMessage[];
  const revert = state.session?.revert;
  let end = state.messageOrder.length;
  if (revert) {
    const index = state.messageOrder.indexOf(revert.messageID);
    if (index >= 0) end = index;
    else {
      // Cleanup removes the original prompt before the rest of the reverted turns.
      const next =
        pending.find((item) => item.sourceId === revert.messageID) ??
        pending.find(
          (item) => item.sourceId === null && item.status === "pending",
        );
      if (next?.parentId === null) end = 0;
      else if (next) {
        const parent = state.messageOrder.indexOf(next.parentId);
        if (parent >= 0) end = parent + 1;
      }
    }
  }
  const visible: OpenCodeServerMessage[] = [];
  for (let i = 0; i < end; i++) {
    const message = state.messagesById[state.messageOrder[i]!];
    if (message) visible.push(message);
  }
  if (revert?.partID) {
    const message = state.messagesById[revert.messageID];
    if (message) {
      const at = message.parts.findIndex((part) => part.id === revert.partID);
      if (at < 0) visible.push(message);
      else if (at > 0)
        visible.push({ ...message, parts: message.parts.slice(0, at) });
    }
  }
  const serverMessageGroups = groupServerMessages(visible);

  const serverMessages = serverMessageGroups
    .map((group) =>
      projectServerMessageGroup(state, group, messageTiming, cache),
    )
    .filter(
      (message): message is OpenCodeProjectedThreadMessage => message !== null,
    );

  const pendingMessages = pending
    .sort((left, right) => left.createdAt - right.createdAt)
    .map((pending) => projectPendingMessage(pending));

  return mergeProjectedMessages(serverMessages, pendingMessages);
}

const threadMessageCache = new WeakMap<
  OpenCodeProjectedThreadMessage,
  ThreadMessage
>();

const toThreadMessage = (
  projected: OpenCodeProjectedThreadMessage,
): ThreadMessage => {
  const cached = threadMessageCache.get(projected);
  if (cached) return cached;

  const { message } = ExportedMessageRepository.fromArray([projected])
    .messages[0]!;
  threadMessageCache.set(projected, message);
  return message;
};

export function projectOpenCodeThreadRepository(
  state: OpenCodeThreadState,
  messageTiming: Record<string, MessageTiming> = {},
): ExportedMessageRepository {
  const messages = projectMessages(
    state,
    messageTiming,
    projectedGroupCache,
  ).map(toThreadMessage);

  return {
    messages: messages.map((message, index) => ({
      parentId: messages[index - 1]?.id ?? null,
      message,
    })),
  };
}

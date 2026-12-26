import {
  fromThreadMessageLike,
  isAssistantError,
  toAssistantError,
  type AppendMessage,
  type CompleteAttachment,
  type DataMessagePart,
  type FileMessagePart,
  type MessagePartStreamStatus,
  type MessageStatus,
  type PartProviderMetadata,
  type RespondToToolApprovalOptions,
  type ThreadAssistantMessagePart,
  type ThreadMessage,
  type ThreadMessageLike,
  type ThreadUserMessagePart,
  type ToolApprovalDisplay,
  type ToolApprovalOption,
  type ToolCallMessagePart,
} from "@assistant-ui/core";
import {
  httpUrlPattern,
  isRecord,
  resolveAudioWireSource,
  resolveFileMediaType,
  resolveImageMediaType,
  stringifyToolCallInput,
  toReceivedFileAttachment,
  toToolCallArgs,
  toMediaWireUrl,
  type ThreadMessageConverter,
} from "@assistant-ui/core/internal";
import type {
  EveMessage,
  EveMessagePart,
  EveToolPart,
  Interaction,
} from "eve/react";
import type { ConversationState, SessionStreamEvent } from "eve/client";
import {
  APPROVE_OPTION_ID,
  DENY_OPTION_ID,
  type Answer,
  type InteractionOutcome,
} from "eve/events";

const ASSISTANT_COMPLETE_STATUS = {
  type: "complete",
  reason: "stop",
} satisfies MessageStatus;

const ASSISTANT_RUNNING_STATUS = {
  type: "running",
} satisfies MessageStatus;

const ASSISTANT_CANCELLED_STATUS = {
  type: "incomplete",
  reason: "cancelled",
} satisfies MessageStatus;

const USER_FALLBACK_STATUS = {
  type: "complete",
  reason: "unknown",
} satisfies MessageStatus;

export type ConvertEveMessagesOptions = {
  /**
   * Marks the last assistant message as running while Eve has a turn in
   * flight. When omitted, a message carrying Eve's `"streaming"` marker is
   * treated as running; pass `false` to settle interrupted messages to a
   * terminal status.
   */
  readonly isRunning?: boolean | undefined;
  /**
   * The Eve session error, mapped onto the assistant message it interrupted.
   */
  readonly error?: unknown;
  readonly getCreatedAt?: ((message: EveMessage) => Date) | undefined;
  /**
   * The session's stream events. A failed or cancelled turn marks its
   * assistant message as incomplete, with a failure's code and message as its
   * error.
   */
  readonly events?: readonly SessionStreamEvent[] | undefined;
};

export type ConvertEveMessagesWithCacheOptions = ConvertEveMessagesOptions & {
  readonly activeTurnId?: string | undefined;
};

const toMessageStatus = (
  message: EveMessage,
  index: number,
  messages: readonly EveMessage[],
  options: ConvertEveMessagesWithCacheOptions,
  interruptedTurns: ReadonlyMap<string, MessageStatus>,
): MessageStatus => {
  if (message.role !== "assistant") return USER_FALLBACK_STATUS;

  const interrupted =
    message.metadata?.turnId === undefined
      ? undefined
      : interruptedTurns.get(message.metadata.turnId);
  if (interrupted) return interrupted;

  const isLast = index === messages.length - 1;
  const belongsToOtherTurn =
    options.activeTurnId !== undefined &&
    message.metadata?.turnId !== undefined &&
    message.metadata.turnId !== options.activeTurnId;
  const isActiveTarget =
    !belongsToOtherTurn &&
    (isLast ||
      (message.metadata?.status === "streaming" &&
        options.activeTurnId !== undefined &&
        message.metadata.turnId === options.activeTurnId));
  const interactions = message.parts.flatMap((part) =>
    part.type === "interaction"
      ? [part]
      : part.type === "tool" && part.interaction
        ? [part.interaction]
        : [],
  );
  const hasPendingApproval = interactions.some(
    (interaction) =>
      interaction.status === "open" && interaction.request.kind !== "sign-in",
  );
  // Scoped to the stale-marker case so a terminalized or errored turn keeps its
  // own status; the hold only claims the fall-through that reads as cancelled.
  const hasPendingAuthorization =
    message.metadata?.status === "streaming" &&
    (!isActiveTarget || options.error === undefined) &&
    interactions.some(
      (interaction) =>
        interaction.status === "open" && interaction.request.kind === "sign-in",
    );

  if (hasPendingApproval) {
    return { type: "requires-action", reason: "tool-calls" };
  }

  // A sign-in is answered outside the thread, so the turn is held on external
  // input rather than on a tool call awaiting a result.
  if (hasPendingAuthorization) {
    return { type: "requires-action", reason: "interrupt" };
  }

  if (message.metadata?.status === "failed") {
    return { type: "incomplete", reason: "error" };
  }

  if (isActiveTarget && options.isRunning === true) {
    return ASSISTANT_RUNNING_STATUS;
  }
  if (message.metadata?.status === "streaming") {
    if (options.isRunning === undefined) {
      return ASSISTANT_RUNNING_STATUS;
    }
    if (isActiveTarget && options.error !== undefined) {
      return {
        type: "incomplete",
        reason: "error",
        error: toAssistantError(options.error),
      };
    }
    return ASSISTANT_CANCELLED_STATUS;
  }

  return ASSISTANT_COMPLETE_STATUS;
};

const sameStatusError = (left: unknown, right: unknown): boolean => {
  if (Object.is(left, right)) return true;
  if (!isAssistantError(left) || !isAssistantError(right)) return false;
  return (
    left.code === right.code &&
    left.message === right.message &&
    left.statusCode === right.statusCode &&
    left.severity === right.severity &&
    left.display === right.display
  );
};

const sameMessageStatus = (
  left: MessageStatus,
  right: MessageStatus,
): boolean =>
  left === right ||
  (left.type === right.type &&
    ("reason" in left ? left.reason : undefined) ===
      ("reason" in right ? right.reason : undefined) &&
    sameStatusError(
      "error" in left ? left.error : undefined,
      "error" in right ? right.error : undefined,
    ));

const toolApprovalOptionsFromInputRequest = (
  inputRequest: Interaction["request"] | undefined,
): readonly ToolApprovalOption[] | undefined => {
  const options = inputRequest?.options;
  if (!options || options.length === 0) return undefined;

  return options.map((option) => ({
    id: option.id,
    kind:
      option.id === APPROVE_OPTION_ID
        ? "allow-once"
        : option.id === DENY_OPTION_ID
          ? "reject-once"
          : `_${option.id}`,
    ...(option.label && { label: option.label }),
    ...(option.description && { description: option.description }),
  }));
};

/**
 * Eve resolves an interaction the moment any answer for it arrives, so the
 * answer shapes it accepts decide both what the renderer may offer and what
 * {@link toEveInputResponse} may submit. A request with no options and no
 * `display` takes a typed answer, which is why the absence of both is not the
 * same as a confirmation.
 */
const isDroppedOptionApproval = (inputRequest: Interaction["request"]) =>
  inputRequest.kind === "approval" && !inputRequest.options?.length;

const acceptsFreeformAnswer = (inputRequest: Interaction["request"]): boolean =>
  inputRequest.display !== "confirmation" &&
  !isDroppedOptionApproval(inputRequest) &&
  (inputRequest.display === "text" ||
    inputRequest.allowFreeform === true ||
    !inputRequest.options?.length);

const toolApprovalDisplay = (
  inputRequest: Interaction["request"],
): ToolApprovalDisplay => {
  // The mapper answers this shape through its approve/cancel branch whatever
  // the request declares, so the projection has to agree: presenting it as a
  // question would offer an answer the mapper turns into a decision.
  if (isDroppedOptionApproval(inputRequest)) return "decision";

  switch (inputRequest.display) {
    case "confirmation":
      return "decision";
    case "select":
      return "select";
    case "text":
      return "text";
    default:
      if (inputRequest.kind === "approval") return "decision";
      return inputRequest.options?.length ? "select" : "text";
  }
};

const toApproval = (
  interaction: Interaction,
): NonNullable<ToolCallMessagePart["approval"]> => {
  const request = interaction.request;
  const options = toolApprovalOptionsFromInputRequest(request);
  const settled = interaction.status === "settled";
  const approved =
    interaction.outcome === "accepted"
      ? true
      : interaction.outcome === "declined"
        ? false
        : undefined;

  return {
    id: interaction.interactionId,
    prompt: request.prompt,
    display: toolApprovalDisplay(request),
    ...(acceptsFreeformAnswer(request) && { allowFreeform: true }),
    ...(settled && approved !== undefined && { approved }),
    ...(settled &&
      approved === undefined && {
        resolution:
          interaction.outcome === "expired"
            ? ("expired" as const)
            : ("cancelled" as const),
      }),
    ...(interaction.reason && { reason: interaction.reason }),
    ...(settled &&
      interaction.answer?.optionId !== undefined && {
        optionId: interaction.answer.optionId,
      }),
    ...(settled &&
      interaction.answer?.text !== undefined && {
        text: interaction.answer.text,
      }),
    ...(options && { options }),
  };
};

const toToolProviderMetadata = (
  interaction: Interaction,
): PartProviderMetadata => {
  const request = interaction.request;
  return {
    eve: {
      interaction: {
        interactionId: interaction.interactionId,
        prompt: request.prompt,
        kind: request.kind,
        ...(request.display !== undefined && { display: request.display }),
        ...(request.allowFreeform !== undefined && {
          allowFreeform: request.allowFreeform,
        }),
        ...(request.options && {
          options: request.options.map((option) => ({ ...option })),
        }),
      },
    },
  };
};

const convertToolPart = (
  part: EveToolPart & { readonly parentCallId?: string },
): Omit<ToolCallMessagePart, "args"> &
  Partial<Pick<ToolCallMessagePart, "args">> => {
  const toolCall: ReturnType<typeof convertToolPart> = {
    type: "tool-call",
    toolCallId: part.callId,
    toolName: part.name,
    ...(part.parentCallId !== undefined && { parentId: part.parentCallId }),
    ...(part.state !== "streaming" && { args: toToolCallArgs(part.input) }),
    argsText:
      part.state === "streaming"
        ? part.inputText
        : stringifyToolCallInput(part.input),
    ...(part.interaction && {
      approval: toApproval(part.interaction),
      providerMetadata: toToolProviderMetadata(part.interaction),
    }),
  };

  switch (part.state) {
    case "completed":
      return { ...toolCall, result: part.output };
    case "failed":
    case "rejected":
    case "cancelled":
      return {
        ...toolCall,
        result: {
          error:
            part.error?.message ??
            part.interaction?.reason ??
            (part.state === "rejected"
              ? "Tool approval denied"
              : part.state === "cancelled"
                ? "Tool call cancelled"
                : "Tool call failed"),
        },
        isError: true,
      };
    default:
      return part.output === undefined
        ? toolCall
        : { ...toolCall, result: part.output, isPreliminary: true };
  }
};

/**
 * Payload of the `authorization` data part the Eve runtime emits for a sign-in
 * interaction. `state` discriminates a pending sign-in from a settled one;
 * every other field is present only when Eve projected it. This converter
 * drops a `url` whose scheme is not `http(s)`, so a renderer can link to it
 * without checking the scheme itself; Eve itself passes through whatever the
 * connector supplied.
 */
export type EveAuthorizationData = {
  readonly state: "required" | "completed";
  readonly name: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly url?: string;
  readonly userCode?: string;
  readonly instructions?: string;
  readonly expiresAt?: string;
  readonly outcome?:
    | "authorized"
    | "declined"
    | "failed"
    | "timed-out"
    | "cancelled";
  readonly reason?: string;
};

const toAuthorizationOutcome = (
  outcome: InteractionOutcome,
): NonNullable<EveAuthorizationData["outcome"]> => {
  switch (outcome) {
    case "accepted":
      return "authorized";
    case "declined":
    case "invalid":
      return "declined";
    case "expired":
      return "timed-out";
    case "failed":
      return "failed";
    default:
      return "cancelled";
  }
};

const convertAuthorizationPart = (
  interaction: Interaction,
): DataMessagePart<EveAuthorizationData> => {
  const signIn = interaction.request.signIn;
  return {
    type: "data",
    name: "authorization",
    data: {
      state: interaction.status === "open" ? "required" : "completed",
      name: signIn?.name ?? interaction.request.title ?? "sign-in",
      ...(signIn?.displayName !== undefined && {
        displayName: signIn.displayName,
      }),
      description: interaction.request.prompt,
      ...(signIn?.url !== undefined &&
        httpUrlPattern.test(signIn.url) && { url: signIn.url }),
      ...(signIn?.userCode !== undefined && { userCode: signIn.userCode }),
      ...(signIn?.instructions !== undefined && {
        instructions: signIn.instructions,
      }),
      ...(signIn?.expiresAt !== undefined && { expiresAt: signIn.expiresAt }),
      ...(interaction.outcome !== undefined && {
        outcome: toAuthorizationOutcome(interaction.outcome),
      }),
      ...(interaction.reason !== undefined && { reason: interaction.reason }),
    },
  };
};

const convertInteractionPart = (
  interaction: Interaction,
): ThreadAssistantMessagePart => {
  if (interaction.request.kind === "sign-in")
    return convertAuthorizationPart(interaction);
  const approval = toApproval(interaction);
  return {
    type: "tool-call",
    toolCallId: interaction.interactionId,
    toolName: interaction.call?.name ?? interaction.request.kind,
    args: toToolCallArgs(interaction.call?.input),
    argsText: stringifyToolCallInput(interaction.call?.input),
    approval,
    providerMetadata: toToolProviderMetadata(interaction),
    ...(interaction.status === "settled" && {
      result: interaction.answer ?? {
        outcome: interaction.outcome,
        reason: interaction.reason,
      },
      ...(interaction.outcome !== "accepted" && { isError: true }),
    }),
  };
};

const convertFilePart = (
  part: Extract<EveMessagePart, { type: "file" }>,
): FileMessagePart | null => {
  if (part.url === undefined) return null;
  return {
    type: "file",
    data: part.url,
    mimeType: resolveFileMediaType(part.url, part.mediaType),
    ...(part.filename && { filename: part.filename }),
    ...(httpUrlPattern.test(part.url) && { sourceType: "url" as const }),
  };
};
const partStateToStatus = (
  state: "done" | "streaming" | undefined,
): MessagePartStreamStatus | undefined =>
  state === "done" ? { type: "complete" } : undefined;

/**
 * A request raised by a subagent reaches the parent session attached to the
 * call that delegated to that subagent, while `interaction.call` identifies
 * the call the request is really about. Such a request is emitted as a
 * separate part carrying that call's name and input, so the decision is never
 * presented as one about the delegating call.
 */
const convertToolParts = (
  part: EveToolPart,
):
  | ReturnType<typeof convertToolPart>
  | [ReturnType<typeof convertToolPart>, ThreadAssistantMessagePart] => {
  const { interaction, ...delegatingCall } = part;
  return interaction?.call === undefined ||
    interaction.call.callId === part.callId
    ? convertToolPart(part)
    : [convertToolPart(delegatingCall), convertInteractionPart(interaction)];
};

const convertAssistantPart = (
  part: EveMessagePart,
): ThreadAssistantMessagePart | ReturnType<typeof convertToolParts> | null => {
  switch (part.type) {
    case "text":
    case "reasoning": {
      const status = partStateToStatus(part.state);
      return {
        type: part.type,
        text: part.text,
        ...(status && { status }),
      };
    }

    case "tool":
      return convertToolParts(part);

    case "interaction":
      return convertInteractionPart(part);

    case "file":
      return convertFilePart(part);

    default:
      return null;
  }
};

const convertUserPart = (
  part: EveMessagePart,
): ThreadUserMessagePart | null => {
  switch (part.type) {
    case "text":
      return { type: "text", text: part.text };

    default:
      return null;
  }
};

const toUserContent = (
  parts: readonly EveMessagePart[],
  attachments: readonly CompleteAttachment[],
): readonly ThreadUserMessagePart[] => {
  const content = parts.map(convertUserPart).filter((part) => part !== null);
  return content.length > 0 || attachments.length > 0
    ? content
    : [{ type: "text", text: "" }];
};

const toUserAttachments = (
  parts: readonly EveMessagePart[],
): CompleteAttachment[] => {
  const attachments: CompleteAttachment[] = [];
  for (const part of parts) {
    if (part.type !== "file") continue;
    const file = convertFilePart(part);
    if (file === null) continue;
    attachments.push(
      toReceivedFileAttachment(
        String(attachments.length),
        file,
        {
          type: "image",
          image: file.data,
          ...(part.filename && { filename: part.filename }),
        },
        part.filename,
      ),
    );
  }
  return attachments;
};

/**
 * Converts a single Eve message into an assistant-ui thread message.
 */
export const convertEveMessage = (
  message: EveMessage,
  index: number,
  messages: readonly EveMessage[],
  options: ConvertEveMessagesOptions = {},
): ThreadMessage =>
  convertEveMessageWithInterruptions(
    message,
    index,
    messages,
    options,
    getInterruptedTurns(options.events),
  );

const buildEveThreadMessage = (
  message: EveMessage,
  createdAt: Date,
  status: MessageStatus,
): ThreadMessage => {
  const metadata = {
    ...(message.metadata?.optimistic && { isOptimistic: true }),
    custom: {
      ...(message.metadata ?? {}),
    },
  };

  const attachments =
    message.role === "user" ? toUserAttachments(message.parts) : [];
  const like: ThreadMessageLike =
    message.role === "user"
      ? {
          role: "user",
          id: message.id,
          createdAt,
          content: toUserContent(message.parts, attachments),
          attachments,
          metadata,
        }
      : {
          role: "assistant",
          id: message.id,
          createdAt,
          content: message.parts.flatMap(
            (part) => convertAssistantPart(part) ?? [],
          ),
          metadata,
        };

  return fromThreadMessageLike(like, message.id, status);
};

const convertEveMessageWithInterruptions = (
  message: EveMessage,
  index: number,
  messages: readonly EveMessage[],
  options: ConvertEveMessagesOptions,
  interruptedTurns: ReadonlyMap<string, MessageStatus>,
): ThreadMessage =>
  buildEveThreadMessage(
    message,
    options.getCreatedAt?.(message) ?? new Date(),
    toMessageStatus(message, index, messages, options, interruptedTurns),
  );

export type InterruptedTurnEventCache = {
  lastEvents: readonly SessionStreamEvent[];
  interruptions: readonly SessionStreamEvent[];
};

// The event log admits a fact on its `type` alone, so `data` can be absent or
// a primitive here even though the type says otherwise. Such a fact is skipped.
const isTurnInterruption = (event: SessionStreamEvent) =>
  isRecord(event.data) &&
  ((event.type === "turn.settled" && event.data.outcome !== "completed") ||
    (event.type === "session.ended" && event.data.outcome === "failed"));

export const collectInterruptedTurnEvents = (
  events: readonly SessionStreamEvent[],
  cache: InterruptedTurnEventCache,
): readonly SessionStreamEvent[] => {
  if (events === cache.lastEvents) return cache.interruptions;

  const scanned = cache.lastEvents;
  const resumesScan =
    scanned.length === 0 ||
    events[scanned.length - 1] === scanned[scanned.length - 1];

  const interruptions = resumesScan ? cache.interruptions : [];
  let nextInterruptions: SessionStreamEvent[] | undefined;
  for (let i = resumesScan ? scanned.length : 0; i < events.length; i++) {
    const event = events[i]!;
    if (isTurnInterruption(event)) {
      nextInterruptions ??= [...interruptions];
      nextInterruptions.push(event);
    }
  }

  cache.lastEvents = events;
  cache.interruptions = nextInterruptions ?? interruptions;
  return cache.interruptions;
};

const getInterruptedTurns = (
  events: readonly SessionStreamEvent[] | undefined,
) => {
  const interrupted = new Map<string, MessageStatus>();
  const sessionFailures = new Map<string, MessageStatus>();
  for (const event of events ?? []) {
    if (!isTurnInterruption(event)) continue;
    if (event.type === "turn.settled" && event.data.outcome === "failed") {
      interrupted.set(event.data.turnId, {
        type: "incomplete",
        reason: "error",
        ...(event.data.error && { error: toAssistantError(event.data.error) }),
      });
    } else if (
      event.type === "turn.settled" &&
      event.data.outcome === "cancelled"
    ) {
      interrupted.set(event.data.turnId, ASSISTANT_CANCELLED_STATUS);
    } else if (
      event.type === "session.ended" &&
      event.data.outcome === "failed" &&
      isRecord(event.data.cause) &&
      "turnId" in event.data.cause
    ) {
      sessionFailures.set(event.data.cause.turnId, {
        type: "incomplete",
        reason: "error",
        ...(event.data.error && { error: toAssistantError(event.data.error) }),
      });
    }
  }
  for (const [turnId, status] of sessionFailures)
    interrupted.set(turnId, status);
  return interrupted;
};

/**
 * Converts Eve's conversation messages into assistant-ui thread messages.
 */
export const convertEveMessages = (
  data: Pick<ConversationState, "messages">,
  options: ConvertEveMessagesOptions = {},
): ThreadMessage[] => {
  const interruptedTurns = getInterruptedTurns(options.events);
  return data.messages.map((message, index, messages) =>
    convertEveMessageWithInterruptions(
      message,
      index,
      messages,
      options,
      interruptedTurns,
    ),
  );
};

export const convertEveMessagesWithCache = (
  converter: ThreadMessageConverter,
  data: Pick<ConversationState, "messages">,
  options: ConvertEveMessagesWithCacheOptions = {},
): ThreadMessage[] => {
  const interruptedTurns = getInterruptedTurns(options.events);
  return converter.convertMessages(data.messages, (cached, message, index) => {
    const createdAt = options.getCreatedAt?.(message) ?? new Date();
    const status = toMessageStatus(
      message,
      index,
      data.messages,
      options,
      interruptedTurns,
    );
    if (
      cached &&
      cached.createdAt.getTime() === createdAt.getTime() &&
      (message.role === "user" ||
        ("status" in cached && sameMessageStatus(cached.status, status)))
    ) {
      return cached;
    }
    return buildEveThreadMessage(message, createdAt, status);
  });
};

/**
 * Structural subset of the message content Eve's `send` API accepts. The
 * helpers declare the shapes they produce and leave assignability to the send
 * call site, checked against the installed version.
 */
export type EveMessageContent =
  | string
  | (
      | { readonly type: "text"; readonly text: string }
      | {
          readonly type: "file";
          readonly data: string;
          readonly mediaType: string;
          readonly filename?: string;
        }
    )[];

type OutboundPart = AppendMessage["content"][number] & {
  readonly contentType?: string | undefined;
};

/**
 * Converts an assistant-ui append message into the message payload accepted by
 * Eve's `send` API.
 */
export const getEveMessageContent = (
  message: AppendMessage,
): EveMessageContent => {
  const content: OutboundPart[] = [
    ...message.content,
    ...(message.attachments?.flatMap((attachment) =>
      attachment.content.map((part) => ({
        ...part,
        contentType: attachment.contentType,
      })),
    ) ?? []),
  ];

  const parts = content.flatMap((part) => {
    const type = part.type;
    switch (type) {
      case "text":
        return { type: "text" as const, text: part.text };

      case "file": {
        const mediaType = resolveFileMediaType(
          part.data,
          part.mimeType?.trim() || part.contentType,
        );
        return {
          type: "file" as const,
          data:
            part.sourceType === "id"
              ? part.data
              : toMediaWireUrl(part.data, mediaType),
          mediaType,
          ...(part.filename && { filename: part.filename }),
        };
      }

      case "image": {
        const mediaType = resolveImageMediaType(part.image, part.contentType);
        return {
          type: "file" as const,
          data: toMediaWireUrl(part.image, mediaType),
          mediaType,
          ...(part.filename && { filename: part.filename }),
        };
      }

      case "audio": {
        const { mediaType, url } = resolveAudioWireSource(part.audio);
        return { type: "file" as const, data: url, mediaType };
      }

      case "data":
        return [];

      default: {
        const _exhaustiveCheck:
          | "generative-ui"
          | "reasoning"
          | "source"
          | "tool-call" = type;
        throw new Error(
          `Unsupported eve append message part type: ${_exhaustiveCheck}`,
        );
      }
    }
  });

  if (parts.length === 1 && parts[0]?.type === "text") {
    return parts[0].text;
  }

  return parts;
};

/**
 * Finds the request of the interaction answered by the given approval id, so
 * the answer mapping can honor the request's display mode.
 */
export const findEveInputRequest = (
  data: Pick<ConversationState, "messages">,
  approvalId: string,
): Interaction["request"] | undefined => {
  for (const message of data.messages) {
    for (const part of message.parts) {
      const interaction =
        part.type === "interaction"
          ? part
          : part.type === "tool"
            ? part.interaction
            : undefined;
      if (interaction?.interactionId === approvalId) return interaction.request;
    }
  }
  return undefined;
};

/**
 * Converts an assistant-ui tool approval response into an Eve `Answer`.
 *
 * When `inputRequest` is known, every returned answer carries an option the
 * request declares, the literal `"approve"` / `"deny"` for an approval that
 * declares no options, or a free-form answer. A literal option match wins,
 * then the `"approve"` / `"deny"` option the response's boolean decision
 * names, then the response's `text` (or its `reason`, for a caller that
 * predates the first-class answer field) when the request takes a free-form
 * answer (`display: "text"`, `allowFreeform`, or no options at all, and never
 * `display: "confirmation"`) and the response is not a refusal.
 *
 * A response `text` to a question that takes a free-form answer is that answer
 * and is submitted as text alone, never as the `"approve"` option: typing an
 * answer sets `approved` because an answer is not a refusal, not because the
 * user picked approve. On a decision the boolean still names the option and
 * the `text` travels with it as a note.
 *
 * A response the known request cannot record as the answer it asked for throws
 * instead of being submitted, because Eve resolves an interaction the moment
 * any answer for it arrives, and an empty one is recorded as an answer with no
 * content. Not sending leaves the interaction open, so the caller can retry or
 * the user can answer it as an ordinary message.
 *
 * With no request to map against, a one-argument call forwards a caller
 * `optionId` as is and otherwise maps the decision to the literal `"approve"` /
 * `"deny"` option every Eve approval declares.
 */
export const toEveInputResponse = (
  response: RespondToToolApprovalOptions,
  inputRequest?: Interaction["request"],
): Answer => {
  const interactionId = response.approvalId;
  const options = inputRequest?.options;
  const text = response.text ?? response.reason;

  if (response.optionId !== undefined) {
    if (
      !inputRequest ||
      options?.some((option) => option.id === response.optionId)
    ) {
      return {
        interactionId,
        optionId: response.optionId,
        ...(text && { text }),
      };
    }
    throw new Error(
      `Eve interaction "${interactionId}" has no option with id "${response.optionId}"; respond with one of: ${
        options?.length
          ? options.map((option) => option.id).join(", ")
          : "(the request carries no options)"
      }`,
    );
  }

  // Text typed into a question comes with `approved` set only because an
  // answer is not a refusal; nobody picked the approve option. The boolean
  // selects no option for it, so a typed "no" is never sent as `approve`, and
  // an empty answer falls through to the throw at the end.
  const isTypedAnswer =
    inputRequest !== undefined &&
    response.text !== undefined &&
    response.approved !== false &&
    toolApprovalDisplay(inputRequest) !== "decision" &&
    acceptsFreeformAnswer(inputRequest);

  const decisionOptionId = response.approved
    ? APPROVE_OPTION_ID
    : DENY_OPTION_ID;
  if (
    !inputRequest ||
    (!isTypedAnswer &&
      ((inputRequest.kind === "approval" && !options?.length) ||
        options?.some((option) => option.id === decisionOptionId)))
  ) {
    return { interactionId, optionId: decisionOptionId, ...(text && { text }) };
  }
  const acceptsText = acceptsFreeformAnswer(inputRequest);
  if (acceptsText && text && response.approved !== false) {
    return { interactionId, text };
  }

  throw new Error(
    `Eve interaction "${interactionId}" (${inputRequest.prompt}) was not answered by this response; ${
      options?.length
        ? `respond with one of: ${options.map((option) => option.id).join(", ")}`
        : !acceptsText
          ? "the request declares no options to respond with"
          : response.approved === false
            ? "a refusal carries no answer for a free-form request; resend with `approved` unset or true and the answer in the response text"
            : "pass the answer as the response text, because the request takes a free-form answer"
    }`,
  );
};

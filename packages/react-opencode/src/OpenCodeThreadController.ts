import type { AppendMessage, ThreadUserMessagePart } from "@assistant-ui/react";
import type {
  OpencodeClient,
  Part,
  PermissionRequest,
  QuestionRequest,
  Session,
  SessionStatus,
} from "@opencode-ai/sdk/v2/client";
import {
  copyMessagesById,
  createOpenCodeThreadState,
  reduceOpenCodeThreadStateInternal,
  isOpenCodeStateRunning,
  type QueuedUserMessage,
} from "./openCodeThreadState";
import type {
  MessageWithParts,
  OpenCodePermissionRequest,
  OpenCodePermissionResponse,
  OpenCodeQuestionRequest,
  QuestionAnswer,
  OpenCodeServerEvent,
  OpenCodeStateEvent,
  OpenCodeThreadControllerLike,
  OpenCodeThreadState,
  OpenCodeUnhandledEvent,
  OpenCodeUserMessageOptions,
  PendingUserMessage,
} from "./types";
import {
  SERVER_CONNECTED_EVENT_TYPE,
  STREAM_RECONNECTED_EVENT_TYPE,
  type OpenCodeEventSource,
} from "./OpenCodeEventSource";
import { generateId } from "@assistant-ui/core";
import {
  resolveFileMediaType,
  resolveImageMediaType,
  type RunLease,
  RunLeases,
  toMediaWireUrl,
} from "@assistant-ui/core/internal";
import { OPEN_CODE_REQUEST_OPTIONS } from "./openCodeRequestOptions";
import {
  convertFilePart,
  isUserSyntheticComment,
} from "./openCodeMessageProjection";
import { serializeOpenCodeParts } from "./serializeUserParts";
import { OpenCodeChildSessions } from "./OpenCodeChildSessions";
import { OpenCodeInteractionRecovery } from "./OpenCodeInteractionRecovery";

/** A regenerate that is still reverting, and the cancel that stopped it. */
type Resend = { readonly run: RunLease; cancel?: RunLease };

type OpenCodeEventSourceProvider = () => Pick<OpenCodeEventSource, "subscribe">;

const getTextContent = (parts: readonly ThreadUserMessagePart[]) =>
  serializeOpenCodeParts(parts).trim();

// The attachment carries a name and content type its parts do not, so they
// ride along rather than being dropped at the flatten. Both the outbound
// prompt and the pending copy read this, so their fingerprints agree.
const flattenMessageParts = (message: AppendMessage) => [
  ...message.content,
  ...(message.attachments?.flatMap((attachment: any) =>
    (attachment.content ?? []).map((part: any) => ({
      ...part,
      ...(part.type === "file" && {
        mimeType: resolveFileMediaType(part, attachment.contentType),
      }),
      ...(attachment.name != null && {
        filename: part.filename ?? attachment.name,
      }),
      ...(attachment.contentType != null && {
        contentType: attachment.contentType,
      }),
    })),
  ) ?? []),
];

const getPromptParts = (message: AppendMessage) => {
  const content = flattenMessageParts(message);

  const promptParts: Array<Record<string, unknown>> = [];
  for (const part of content) {
    if (part.type === "text") {
      promptParts.push({ type: "text", text: part.text });
      continue;
    }

    if (part.type === "image") {
      // OpenCode has no image part: its input union is text, file, agent and
      // subtask, so an `image` part never reached the model.
      const mime = resolveImageMediaType(
        part.image,
        (part as { contentType?: string }).contentType,
      );
      promptParts.push({
        type: "file",
        ...(part.filename != null && { filename: part.filename }),
        mime,
        url: toMediaWireUrl(part.image, mime),
      });
      continue;
    }

    if (part.type === "file") {
      const fileMime = resolveFileMediaType(part);
      promptParts.push({
        type: "file",
        filename: part.filename,
        mime: fileMime,
        // An `id` reference is an opaque handle this adapter cannot send, left
        // unwrapped so it fails loudly rather than shipping a corrupt payload.
        url:
          part.sourceType === "id"
            ? part.data
            : toMediaWireUrl(part.data, fileMime),
      });
    }
  }

  return promptParts;
};

const isPromptPart = (part: Part) =>
  // The server derives synthetic text from the prompt's files and adds it again
  // when they are sent. Review comments are synthetic too, but the user wrote
  // them.
  (part.type === "text" && (!part.synthetic || isUserSyntheticComment(part))) ||
  part.type === "file" ||
  part.type === "agent" ||
  part.type === "subtask";

const toPromptPart = ({
  id: _id,
  sessionID: _sessionID,
  messageID: _messageID,
  ...part
}: Part): Record<string, unknown> => part;

const toPendingParts = (parts: readonly Part[]): ThreadUserMessagePart[] =>
  parts.flatMap((part): ThreadUserMessagePart[] => {
    if (part.type === "text") return [{ type: "text", text: part.text }];
    if (part.type === "file") return [convertFilePart(part)];
    return [];
  });

const getRecordValue = (
  record: Record<string, unknown>,
  keys: readonly string[],
) => {
  for (const key of keys) {
    if (key in record) {
      return record[key];
    }
  }

  return undefined;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const toPermissionRequest = (
  value: unknown,
): OpenCodePermissionRequest | null => {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.sessionID !== "string" ||
    typeof value.permission !== "string"
  ) {
    return null;
  }

  const metadata = isRecord(value.metadata) ? value.metadata : {};

  const titleValue = getRecordValue(metadata, ["title", "message", "prompt"]);
  const toolNameValue = getRecordValue(metadata, [
    "toolName",
    "tool",
    "name",
    "permission",
  ]);
  const toolInputValue = getRecordValue(metadata, [
    "toolInput",
    "input",
    "args",
    "arguments",
  ]);

  const request = value as PermissionRequest;
  return {
    id: request.id,
    sessionId: request.sessionID,
    permission: request.permission,
    patterns: Array.isArray(request.patterns) ? request.patterns : [],
    metadata,
    always: Array.isArray(request.always) ? request.always : [],
    tool: request.tool,
    toolName:
      typeof toolNameValue === "string" ? toolNameValue : request.permission,
    toolInput: toolInputValue,
    title: typeof titleValue === "string" ? titleValue : undefined,
    askedAt: Date.now(),
    raw: request,
  };
};

const extractPermissionRequest = (
  event: OpenCodeServerEvent,
): OpenCodePermissionRequest | null => toPermissionRequest(event.properties);

const toQuestionRequest = (value: unknown): OpenCodeQuestionRequest | null => {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.sessionID !== "string" ||
    !Array.isArray(value.questions)
  ) {
    return null;
  }

  const request = value as QuestionRequest;
  return {
    ...request,
    askedAt: Date.now(),
  };
};

const toRequests = <T>(
  items: readonly unknown[],
  parse: (value: unknown) => T | null,
): T[] | null => {
  const requests: T[] = [];
  for (const item of items) {
    const request = parse(item);
    if (!request) return null;
    requests.push(request);
  }
  return requests;
};

const extractQuestionRequest = (
  event: OpenCodeServerEvent,
): OpenCodeQuestionRequest | null => toQuestionRequest(event.properties);

const hasSamePermissionPayload = (
  left: OpenCodePermissionRequest,
  right: OpenCodePermissionRequest,
) => JSON.stringify(left.raw) === JSON.stringify(right.raw);

const hasSameQuestionPayload = (
  left: OpenCodeQuestionRequest,
  right: OpenCodeQuestionRequest,
) => {
  const { askedAt: _leftAskedAt, ...leftPayload } = left;
  const { askedAt: _rightAskedAt, ...rightPayload } = right;
  return JSON.stringify(leftPayload) === JSON.stringify(rightPayload);
};

const normalizeUnhandledEvent = (
  event: OpenCodeServerEvent,
): OpenCodeUnhandledEvent => ({
  type: event.type,
  sessionId: event.sessionId,
  properties: event.properties as Record<string, unknown>,
  seenAt: Date.now(),
});

const isSupportedDelta = (
  state: OpenCodeThreadState,
  messageId: string,
  partId: string,
  field: string,
) => {
  const message = state.messagesById[messageId];
  const part = message?.parts.find((candidate) => candidate.id === partId);
  if (!part) return false;

  return (
    field === "text" && (part.type === "text" || part.type === "reasoning")
  );
};

type HistorySyncWindow = {
  sessionChanged: boolean;
  changedMessageIds: Set<string>;
  removedMessageIds: Set<string>;
  changedPartIds: Set<string>;
  updatedParts: Map<
    string,
    {
      messageId: string;
      part: MessageWithParts["parts"][number];
    }
  >;
  pendingDeltaBases: Map<string, string>;
  removedPartIds: Set<string>;
};

const historyPartKey = (messageId: string, partId: string) =>
  `${messageId}\0${partId}`;

const extendsLoadedText = (
  live: MessageWithParts["parts"][number],
  loaded: MessageWithParts["parts"][number],
) =>
  live.type === loaded.type &&
  "text" in live &&
  "text" in loaded &&
  live.text.length > loaded.text.length &&
  live.text.startsWith(loaded.text);

const mergeHistoryMessages = (
  messages: readonly MessageWithParts[],
  state: OpenCodeThreadState,
  syncWindow: HistorySyncWindow,
) => {
  if (
    syncWindow.changedMessageIds.size === 0 &&
    syncWindow.removedMessageIds.size === 0
  )
    return messages.slice();

  const seenMessageIds = new Set<string>();
  const merged: MessageWithParts[] = [];
  for (const message of messages) {
    const messageId = message.info.id;
    seenMessageIds.add(messageId);
    if (syncWindow.removedMessageIds.has(messageId)) continue;
    if (!syncWindow.changedMessageIds.has(messageId)) {
      merged.push(message);
      continue;
    }

    const current = state.messagesById[messageId];
    const currentParts = new Map(current?.parts.map((part) => [part.id, part]));
    const loadedPartIds = new Set(message.parts.map((part) => part.id));
    const parts = message.parts.flatMap((part) => {
      const key = historyPartKey(messageId, part.id);
      if (syncWindow.removedPartIds.has(key)) return [];
      if (!syncWindow.changedPartIds.has(key)) return [part];
      const live =
        currentParts.get(part.id) ?? syncWindow.updatedParts.get(key)?.part;
      const deltaBase = syncWindow.pendingDeltaBases.get(key);
      if (
        deltaBase !== undefined &&
        "text" in part &&
        part.text !== deltaBase
      ) {
        return [part];
      }
      return [live && extendsLoadedText(live, part) ? live : part];
    });
    const appendIfMissing = (part: MessageWithParts["parts"][number]) => {
      const key = historyPartKey(messageId, part.id);
      if (loadedPartIds.has(part.id) || syncWindow.removedPartIds.has(key)) {
        return;
      }
      loadedPartIds.add(part.id);
      parts.push(part);
    };
    for (const part of current?.parts ?? []) {
      if (syncWindow.changedPartIds.has(historyPartKey(messageId, part.id))) {
        appendIfMissing(part);
      }
    }
    for (const update of syncWindow.updatedParts.values()) {
      if (update.messageId === messageId) appendIfMissing(update.part);
    }
    merged.push({
      info: message.info,
      parts,
    });
  }

  for (const messageId of syncWindow.changedMessageIds) {
    if (seenMessageIds.has(messageId)) continue;
    const current = state.messagesById[messageId];
    if (current?.info) {
      merged.push({ info: current.info, parts: [...current.parts] });
    }
  }

  return merged;
};

export class OpenCodeThreadController implements OpenCodeThreadControllerLike {
  private state: OpenCodeThreadState;
  private readonly listeners = new Set<() => void>();
  private readonly getEventSource: OpenCodeEventSourceProvider;
  private unsubscribeFromEvents: (() => void) | null = null;
  private loadPromise: Promise<void> | null = null;
  private historySyncWindow: HistorySyncWindow | null = null;
  private activityRevision = 0;
  private readonly runLeases = new RunLeases();
  private readonly revertLeases = new RunLeases();
  private resend: Resend | undefined;
  private readonly recovery = {
    permission: new OpenCodeInteractionRecovery(),
    question: new OpenCodeInteractionRecovery(),
  };
  private backgroundRefreshQueued = false;
  private reconnectSyncToken = 0;
  private readonly childSessions: OpenCodeChildSessions<OpenCodeThreadController>;
  private readonly stagedMessages = new Map<
    string,
    {
      message: AppendMessage;
      options: OpenCodeUserMessageOptions | undefined;
      pending: PendingUserMessage;
    }
  >();

  private readonly client: OpencodeClient;
  private readonly sessionId: string;

  constructor(
    client: OpencodeClient,
    getEventSource: OpenCodeEventSourceProvider,
    sessionId: string,
  ) {
    this.client = client;
    this.sessionId = sessionId;
    this.state = createOpenCodeThreadState(sessionId);
    this.getEventSource = getEventSource;
    this.childSessions = new OpenCodeChildSessions(
      {
        getState: () => this.state,
        setState: (state) => {
          this.state = state;
        },
        notifyListeners: () => this.notifyListeners(),
        hasListeners: () => this.listeners.size > 0,
        createController: (childSessionId, ancestorSessionIds) => {
          const controller = new OpenCodeThreadController(
            this.client,
            this.getEventSource,
            childSessionId,
          );
          controller.childSessions.adoptAsChild(ancestorSessionIds);
          controller.recovery.permission.inherit(this.recovery.permission);
          controller.recovery.question.inherit(this.recovery.question);
          controller.replayInteractionRecoveryEvents();
          return { controller, discard: () => controller.discard() };
        },
      },
      sessionId,
    );
  }

  private cancelInteractionRecovery() {
    this.reconnectSyncToken += 1;
    this.recovery.permission.reset(null);
    this.recovery.question.reset(null);
    for (const controller of this.childSessions.controllers()) {
      controller.cancelInteractionRecovery();
    }
  }

  private retainInteractionRecoveryEvent(event: OpenCodeServerEvent) {
    if (this.childSessions.isChildSession || !event.sessionId) return;
    switch (event.type) {
      case "permission.asked":
        this.recovery.permission.retain(
          event.sessionId,
          event,
          extractPermissionRequest,
        );
        break;
      case "permission.replied":
        this.recovery.permission.retain(event.sessionId, event);
        break;
      case "question.asked":
        this.recovery.question.retain(
          event.sessionId,
          event,
          extractQuestionRequest,
        );
        break;
      case "question.replied":
      case "question.rejected":
        this.recovery.question.retain(event.sessionId, event);
        break;
    }
  }

  private replayInteractionRecoveryEvents() {
    for (const { asked, settled } of [
      ...(this.recovery.permission.events.get(this.sessionId)?.values() ?? []),
      ...(this.recovery.question.events.get(this.sessionId)?.values() ?? []),
    ]) {
      if (asked) this.handleServerEvent(asked);
      if (settled) this.handleServerEvent(settled);
    }
  }

  private notifyListeners() {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (error) {
        console.error("[react-opencode] Listener threw an error", error);
      }
    }
  }

  private discard() {
    this.loadPromise = null;
    this.historySyncWindow = null;
    this.backgroundRefreshQueued = false;
    this.cancelInteractionRecovery();
    this.unsubscribeFromEvents?.();
    this.unsubscribeFromEvents = null;
    this.childSessions.discard();
    this.listeners.clear();
  }

  private ensureEventSubscription() {
    if (this.unsubscribeFromEvents) return;

    let recovered = false;
    this.unsubscribeFromEvents = this.getEventSource().subscribe((event) => {
      if (event.type === STREAM_RECONNECTED_EVENT_TYPE) {
        recovered = true;
        this.handleStreamReconnect();
        return;
      }
      if (event.type === SERVER_CONNECTED_EVENT_TYPE) {
        // The server does not replay what it was already waiting on.
        if (!recovered) this.recoverServerState(true);
        recovered = true;
        return;
      }
      this.retainInteractionRecoveryEvent(event);
      if (event.sessionId !== this.sessionId) return;
      this.handleServerEvent(event);
    });
  }

  private collectInteractionRecoveryTargets(
    targets = new Map<string, OpenCodeThreadController>(),
    recoveryToken?: number,
  ) {
    if (recoveryToken !== undefined) {
      this.recovery.permission.reset(recoveryToken);
      this.recovery.question.reset(recoveryToken);
    }
    targets.set(this.sessionId, this);
    for (const controller of this.childSessions.controllers()) {
      controller.collectInteractionRecoveryTargets(targets, recoveryToken);
    }
    return targets;
  }

  private reconcilePermissions(requests: readonly OpenCodePermissionRequest[]) {
    const pending = this.recovery.permission.reconcile(
      requests,
      this.sessionId,
      {
        sessionOf: (request) => request.sessionId,
        getPending: () => this.state.interactions.permissions.pending,
        isSettled: (id) => !!this.state.interactions.permissions.resolved[id],
        samePayload: hasSamePermissionPayload,
        settle: (request, event) => {
          const reply = event.properties.reply;
          if (reply === "once" || reply === "always" || reply === "reject") {
            this.dispatchSettled(
              { type: "permission.asked", request },
              { type: "permission.replied", permissionId: request.id, reply },
            );
          }
        },
      },
    );
    this.dispatch({ type: "permissions.reconciled", pending });
  }

  private reconcileQuestions(requests: readonly OpenCodeQuestionRequest[]) {
    const pending = this.recovery.question.reconcile(requests, this.sessionId, {
      sessionOf: (request) => request.sessionID,
      getPending: () => this.state.interactions.questions.pending,
      isSettled: (id) =>
        !!(
          this.state.interactions.questions.answered[id] ??
          this.state.interactions.questions.rejected[id]
        ),
      samePayload: hasSameQuestionPayload,
      settle: (request, event) => {
        const answers = event.properties.answers;
        if (event.type === "question.rejected") {
          this.dispatchSettled(
            { type: "question.asked", request },
            { type: "question.rejected", questionId: request.id },
          );
        } else if (Array.isArray(answers)) {
          this.dispatchSettled(
            { type: "question.asked", request },
            { type: "question.replied", questionId: request.id, answers },
          );
        }
      },
    });
    this.dispatch({ type: "questions.reconciled", pending });
  }

  private handleStreamReconnect() {
    this.refreshInBackground();
    this.recoverServerState(false);
  }

  private recoverServerState(opening: boolean) {
    const token = ++this.reconnectSyncToken;
    const activityRevision = this.activityRevision;

    if (this.childSessions.isChildSession) return;
    const interactionRecoveryTargets = this.collectInteractionRecoveryTargets(
      new Map(),
      token,
    );

    void this.client.session
      .status(undefined, OPEN_CODE_REQUEST_OPTIONS)
      .catch(() => null)
      .then((response) => {
        if (
          !response ||
          token !== this.reconnectSyncToken ||
          activityRevision !== this.activityRevision
        )
          return;
        const status = response.data?.[this.sessionId];
        // A prompt sent just before opening may not have reached the server.
        if (opening && (status?.type ?? "idle") === "idle") return;
        if (status) {
          this.dispatch({ type: "session.status", status });
        } else {
          this.dispatch({ type: "session.idle", sessionId: this.sessionId });
        }
      });

    const recover = <T>(
      kind: keyof typeof this.recovery,
      list: Promise<{ data?: unknown }>,
      parse: (value: unknown) => T | null,
      reconcile: (controller: OpenCodeThreadController, requests: T[]) => void,
    ) =>
      list
        .catch(() => null)
        .then(async (response) => {
          if (token !== this.reconnectSyncToken) return;
          const controllers = new Set(interactionRecoveryTargets.values());
          try {
            const requests = Array.isArray(response?.data)
              ? toRequests(response.data, parse)
              : null;
            await this.visitInteractionRecoveryTree(
              (controller) => {
                controllers.add(controller);
                if (requests) reconcile(controller, requests);
              },
              () => token === this.reconnectSyncToken,
            );
          } finally {
            for (const controller of this.collectInteractionRecoveryTargets().values()) {
              controllers.add(controller);
            }
            for (const controller of controllers)
              controller.recovery[kind].finish(token);
          }
        });

    void recover(
      "permission",
      this.client.permission.list(undefined, OPEN_CODE_REQUEST_OPTIONS),
      toPermissionRequest,
      (controller, requests) => controller.reconcilePermissions(requests),
    );
    void recover(
      "question",
      this.client.question.list(undefined, OPEN_CODE_REQUEST_OPTIONS),
      toQuestionRequest,
      (controller, requests) => controller.reconcileQuestions(requests),
    );
  }

  public dispose() {
    this.cancelInteractionRecovery();
    this.unsubscribeFromEvents?.();
    this.unsubscribeFromEvents = null;
    this.childSessions.detachAll();
    this.listeners.clear();
  }

  public getState = () => {
    return this.state;
  };

  public subscribe = (listener: () => void) => {
    const wasDetached = this.listeners.size === 0;
    this.listeners.add(listener);
    this.ensureEventSubscription();
    if (wasDetached) {
      this.childSessions.attachAll();
    }

    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) {
        this.unsubscribeFromEvents?.();
        this.unsubscribeFromEvents = null;
        this.childSessions.detachAll();
      }
    };
  };

  public async load(force = false) {
    if (this.loadPromise && !force) return this.loadPromise;

    this.backgroundRefreshQueued = false;
    this.dispatch({ type: "history.loading" });
    const previousWindow = this.historySyncWindow;
    const syncWindow: HistorySyncWindow = {
      sessionChanged: false,
      changedMessageIds: new Set(previousWindow?.changedMessageIds),
      removedMessageIds: new Set(previousWindow?.removedMessageIds),
      changedPartIds: new Set(previousWindow?.changedPartIds),
      updatedParts: new Map(previousWindow?.updatedParts),
      pendingDeltaBases: new Map(previousWindow?.pendingDeltaBases),
      removedPartIds: new Set(previousWindow?.removedPartIds),
    };
    this.historySyncWindow = syncWindow;

    const request = Promise.all([
      this.client.session.get(
        { sessionID: this.sessionId },
        OPEN_CODE_REQUEST_OPTIONS,
      ),
      this.client.session.messages(
        { sessionID: this.sessionId },
        OPEN_CODE_REQUEST_OPTIONS,
      ),
    ])
      .then(([sessionResponse, messagesResponse]) => {
        if (this.loadPromise !== request || this.backgroundRefreshQueued)
          return;
        this.historySyncWindow = null;
        const messages = mergeHistoryMessages(
          (messagesResponse.data ?? []) as MessageWithParts[],
          this.state,
          syncWindow,
        );
        this.dispatchHistoryLoaded(
          {
            type: "history.loaded",
            session: syncWindow.sessionChanged
              ? this.state.session
              : (sessionResponse.data ?? null),
            messages,
          },
          syncWindow.changedMessageIds,
        );
      })
      .catch((error) => {
        if (this.loadPromise !== request) throw error;
        this.historySyncWindow = null;
        this.dispatch({ type: "history.failed", error });
        throw error;
      })
      .finally(() => {
        if (this.loadPromise === request) {
          this.loadPromise = null;
          if (this.backgroundRefreshQueued) {
            this.backgroundRefreshQueued = false;
            void this.refreshInBackground();
          }
        }
      });

    this.loadPromise = request;
    return request;
  }

  public refresh() {
    return this.load(true);
  }

  private createPendingMessage(
    message: Pick<AppendMessage, "parentId" | "sourceId" | "runConfig">,
    parts: readonly ThreadUserMessagePart[],
  ): PendingUserMessage {
    return {
      clientId: generateId(),
      sessionId: this.sessionId,
      createdAt: Date.now(),
      parentId: message.parentId,
      sourceId: message.sourceId,
      runConfig: message.runConfig,
      parts,
      contentText: getTextContent(parts),
      status: "pending",
    };
  }

  private async promptMessage(
    parts: readonly Record<string, unknown>[],
    pending: PendingUserMessage,
    options?: OpenCodeUserMessageOptions,
    variant?: string,
  ) {
    this.runLeases.begin();
    this.dispatch({ type: "run.started" });

    try {
      await this.client.session.promptAsync(
        {
          sessionID: this.sessionId,
          // The SDK currently infers a narrower payload shape than the runtime
          // accepts here, so we cast at the boundary instead of widening types
          // throughout the caller stack.
          parts: parts as never,
          ...(options?.model ? { model: options.model } : {}),
          ...(options?.agent ? { agent: options.agent } : {}),
          ...(options?.noReply ? { noReply: options.noReply } : {}),
          ...(variant ? { variant } : {}),
        },
        OPEN_CODE_REQUEST_OPTIONS,
      );
    } catch (error) {
      this.dispatch({
        type: "local.message.failed",
        clientId: pending.clientId,
        error,
      });
      throw error;
    }
  }

  public async sendMessage(
    message: AppendMessage,
    options?: OpenCodeUserMessageOptions,
  ) {
    if (message.role !== "user") {
      throw new Error("OpenCode only supports sending user messages");
    }

    const pending = this.createPendingMessage(
      message,
      flattenMessageParts(message) as readonly ThreadUserMessagePart[],
    );
    this.dispatch({ type: "local.message.queued", pending });
    await this.promptMessage(getPromptParts(message), pending, options);
  }

  public async stageMessage(
    message: AppendMessage,
    options?: OpenCodeUserMessageOptions,
  ) {
    if (message.role !== "user") {
      throw new Error("OpenCode only supports sending user messages");
    }

    const pending = this.createPendingMessage(
      message,
      flattenMessageParts(message) as readonly ThreadUserMessagePart[],
    );
    this.stagedMessages.set(`local:${pending.clientId}`, {
      message,
      options,
      pending,
    });
    const queued: QueuedUserMessage = { ...pending, staged: true };
    this.dispatch({ type: "local.message.queued", pending: queued });
  }

  public async sendStagedMessage(
    parentId: string,
    options?: OpenCodeUserMessageOptions,
  ) {
    const staged = this.stagedMessages.get(parentId);
    if (!staged) return false;

    const queued: QueuedUserMessage | undefined =
      this.state.pendingUserMessages[staged.pending.clientId];
    if (queued?.staged || queued?.status === "failed") {
      this.dispatch({ type: "local.message.queued", pending: staged.pending });
    }

    await this.promptMessage(
      getPromptParts(staged.message),
      staged.pending,
      options ?? staged.options,
    );
    this.stagedMessages.delete(parentId);
    return true;
  }

  public async regenerate(
    messageId: string,
    options?: OpenCodeUserMessageOptions,
  ) {
    const message = this.state.messagesById[messageId];
    const promptParts = message?.parts.filter(isPromptPart) ?? [];
    if (message?.info?.role !== "user" || promptParts.length === 0) {
      throw new Error(
        "OpenCode can only regenerate the reply to a sent user message",
      );
    }
    const { agent, model } = message.info;

    const resend: Resend = { run: this.runLeases.begin() };
    this.resend = resend;
    this.dispatch({ type: "run.started" });
    try {
      if (!(await this.updateRevert(messageId))) {
        if (
          resend.run.isCurrent() &&
          this.state.runState.type === "reverting"
        ) {
          this.dispatch({ type: "session.idle", sessionId: this.sessionId });
        }
        return;
      }
    } finally {
      // The server has no run to abort yet, so it need not report the end of a
      // cancel that arrives here.
      if (
        resend.cancel?.isCurrent() &&
        this.state.runState.type === "cancelling"
      ) {
        this.dispatch({ type: "session.idle", sessionId: this.sessionId });
      }
    }
    if (!resend.run.isCurrent()) return;

    // Reverting only marks the messages; the server deletes them, and answers
    // again, when the next prompt arrives.
    const pending = this.createPendingMessage(
      {
        parentId:
          this.state.messageOrder[
            this.state.messageOrder.indexOf(messageId) - 1
          ] ?? null,
        sourceId: messageId,
        runConfig: undefined,
      },
      toPendingParts(promptParts),
    );
    this.dispatch({ type: "local.message.queued", pending });
    await this.promptMessage(
      promptParts.map(toPromptPart),
      pending,
      {
        model:
          options?.model ??
          (model && { providerID: model.providerID, modelID: model.modelID }),
        agent: options?.agent ?? agent,
        noReply: options?.noReply,
      },
      options?.model ? undefined : model?.variant,
    );
  }

  public async cancel() {
    const { resend } = this;
    const interruptsResend =
      resend?.run.isCurrent() || resend?.cancel?.isCurrent();
    const runLease = this.runLeases.begin();
    if (resend && interruptsResend) resend.cancel = runLease;
    this.dispatch({ type: "run.cancelling" });
    try {
      await this.client.session.abort(
        {
          sessionID: this.sessionId,
        },
        OPEN_CODE_REQUEST_OPTIONS,
      );
    } catch (error) {
      if (
        runLease.isCurrent() &&
        this.state.runState.type !== "idle" &&
        this.state.runState.type !== "error"
      ) {
        this.dispatch({ type: "run.failed", error });
      }
      throw error;
    }
  }

  public async revert(messageId: string) {
    await this.updateRevert(messageId);
  }

  public async unrevert() {
    await this.updateRevert(undefined);
  }

  private async updateRevert(messageId: string | undefined) {
    const runLease = this.runLeases.current();
    const revertLease = this.revertLeases.begin();
    const isCurrent = () => runLease.isCurrent() && revertLease.isCurrent();
    const previous = this.state.session;
    const supersedesResend =
      this.resend?.run.isCurrent() && this.state.runState.type === "reverting";
    // An idle session sends no busy-to-idle transition after a revert.
    const wasRunning =
      messageId !== undefined && isOpenCodeStateRunning(this.state);
    if (wasRunning) this.dispatch({ type: "run.reverting" });
    try {
      const sessionID = this.sessionId;
      const { data } =
        messageId === undefined
          ? await this.client.session.unrevert(
              { sessionID },
              OPEN_CODE_REQUEST_OPTIONS,
            )
          : await this.client.session.revert(
              { sessionID, messageID: messageId },
              OPEN_CODE_REQUEST_OPTIONS,
            );
      const session = this.state.session;
      if (
        isCurrent() &&
        data &&
        (!session ||
          (data.time?.updated !== undefined &&
          session.time?.updated !== undefined
            ? data.time.updated >= session.time.updated
            : session === previous))
      ) {
        this.dispatch({ type: "session.updated", session: data });
      }
      if (
        supersedesResend &&
        isCurrent() &&
        this.state.runState.type === "reverting"
      ) {
        this.dispatch({ type: "session.idle", sessionId: this.sessionId });
      }
      return (
        isCurrent() &&
        this.state.session?.revert?.messageID === data?.revert?.messageID
      );
    } catch (error) {
      if (
        (messageId !== undefined || supersedesResend) &&
        isCurrent() &&
        (!wasRunning || this.state.runState.type === "reverting")
      ) {
        this.dispatch({ type: "run.failed", error });
      }
      throw error;
    }
  }

  public async fork(messageId: string) {
    const response = await this.client.session.fork(
      {
        sessionID: this.sessionId,
        messageID: messageId,
      },
      OPEN_CODE_REQUEST_OPTIONS,
    );
    if (!response.data?.id) {
      throw new Error("Failed to fork OpenCode session");
    }
    return response.data.id;
  }

  public replyToPermission(
    permissionId: string,
    response: OpenCodePermissionResponse,
  ) {
    return this.recovery.permission.reply(
      permissionId,
      () =>
        this.client.permission.reply(
          {
            requestID: permissionId,
            reply: response,
          },
          OPEN_CODE_REQUEST_OPTIONS,
        ),
      () =>
        this.dispatch({
          type: "permission.replied",
          permissionId,
          reply: response,
        }),
    );
  }

  public replyToQuestion(
    questionId: string,
    answers: readonly QuestionAnswer[],
  ) {
    return this.recovery.question.reply(
      questionId,
      () =>
        this.client.question.reply(
          {
            requestID: questionId,
            answers: answers.slice(),
          },
          OPEN_CODE_REQUEST_OPTIONS,
        ),
      () =>
        this.dispatch({
          type: "question.replied",
          questionId,
          answers,
        }),
    );
  }

  public rejectQuestion(questionId: string) {
    return this.recovery.question.reply(
      questionId,
      () =>
        this.client.question.reject(
          {
            requestID: questionId,
          },
          OPEN_CODE_REQUEST_OPTIONS,
        ),
      () =>
        this.dispatch({
          type: "question.rejected",
          questionId,
        }),
    );
  }

  private async refreshInBackground() {
    if (this.loadPromise) {
      this.backgroundRefreshQueued = true;
    } else {
      void this.refresh().catch(() => undefined);
    }

    await this.waitForLoadChain();
  }

  private async waitForLoadChain() {
    let previousLoad: Promise<void> | null = null;
    while (this.loadPromise && this.loadPromise !== previousLoad) {
      previousLoad = this.loadPromise;
      await previousLoad.catch(() => undefined);
    }
  }

  private async visitInteractionRecoveryTree(
    visit: (controller: OpenCodeThreadController) => void,
    isCurrent: () => boolean,
  ): Promise<void> {
    if (!isCurrent()) return;
    visit(this);
    const children = new Set(this.childSessions.controllers());
    await Promise.all([
      ...[...children].map((controller) =>
        controller.visitInteractionRecoveryTree(visit, isCurrent),
      ),
      this.waitForLoadChain().then(async () => {
        if (!isCurrent()) return;
        await Promise.all(
          [...this.childSessions.controllers()]
            .filter((controller) => !children.has(controller))
            .map((controller) =>
              controller.visitInteractionRecoveryTree(visit, isCurrent),
            ),
        );
      }),
    ]);
  }

  private handleServerEvent(event: OpenCodeServerEvent) {
    switch (event.type) {
      case "session.updated": {
        const session = event.properties.info as Session | undefined;
        if (!session || typeof session !== "object") return;
        const current = this.state.session;
        if (current && session.time?.updated !== undefined) {
          if (session.time.updated < current.time?.updated) return;
          // Conflicting updates within one millisecond cannot be ordered by timestamp.
          if (
            session.time.updated === current.time?.updated &&
            (session.revert?.messageID !== current.revert?.messageID ||
              session.revert?.partID !== current.revert?.partID)
          ) {
            void this.refreshInBackground();
            return;
          }
        }
        this.dispatch({ type: "session.updated", session });
        return;
      }

      case "session.status":
        if (event.properties.status) {
          this.dispatch({
            type: "session.status",
            status: event.properties.status as SessionStatus,
          });
        }
        return;

      case "session.idle":
        this.dispatch({ type: "session.idle", sessionId: this.sessionId });
        return;

      case "session.compacted":
        this.dispatch({ type: "session.compacted", sessionId: this.sessionId });
        void this.refreshInBackground();
        return;

      case "session.error":
        if (event.properties.error !== undefined) {
          this.dispatch({
            type: "run.failed",
            error: event.properties.error,
          });
          return;
        }
        break;

      case "message.updated": {
        const info = event.properties.info;
        if (info && typeof info === "object" && "id" in info) {
          this.dispatch({
            type: "message.updated",
            info: info as never,
          });
        }
        return;
      }

      case "message.removed":
        if (typeof event.properties.messageID === "string") {
          this.dispatch({
            type: "message.removed",
            messageId: event.properties.messageID,
          });
        }
        return;

      case "message.part.updated": {
        const part = event.properties.part;
        const messageId =
          part &&
          typeof part === "object" &&
          "messageID" in part &&
          typeof part.messageID === "string"
            ? part.messageID
            : undefined;

        if (messageId && part && typeof part === "object") {
          const stateEvent = {
            type: "part.updated" as const,
            messageId,
            part: part as never,
          };
          if (!(messageId in this.state.messagesById)) {
            void this.refreshInBackground();
            this.trackHistoryEvent(stateEvent);
            return;
          }

          this.dispatch(stateEvent);
        }
        return;
      }

      case "message.part.delta":
        if (
          typeof event.properties.messageID === "string" &&
          typeof event.properties.partID === "string" &&
          typeof event.properties.field === "string" &&
          typeof event.properties.delta === "string"
        ) {
          const { messageID, partID, field, delta } = event.properties;
          const stateEvent = {
            type: "part.delta" as const,
            messageId: messageID,
            partId: partID,
            field,
            delta,
          };

          if (isSupportedDelta(this.state, messageID, partID, field)) {
            this.dispatch(stateEvent);
          } else {
            void this.refreshInBackground();
            this.trackHistoryEvent(stateEvent);
          }
        }
        return;

      case "message.part.removed":
        if (
          typeof event.properties.messageID === "string" &&
          typeof event.properties.partID === "string"
        ) {
          const stateEvent = {
            type: "part.removed" as const,
            messageId: event.properties.messageID,
            partId: event.properties.partID,
          };
          if (!(event.properties.messageID in this.state.messagesById)) {
            void this.refreshInBackground();
            this.trackHistoryEvent(stateEvent);
            return;
          }

          this.dispatch(stateEvent);
        }
        return;

      case "permission.asked": {
        const request = extractPermissionRequest(event);
        if (request) {
          this.recovery.permission.record(request.id, "asked");
          this.dispatch({
            type: "permission.asked",
            request,
          });
        }
        return;
      }

      case "permission.replied":
        if (typeof event.properties.requestID === "string") {
          this.recovery.permission.record(
            event.properties.requestID,
            "settled",
          );
          if (
            event.properties.reply !== "once" &&
            event.properties.reply !== "always" &&
            event.properties.reply !== "reject"
          ) {
            return;
          }
          this.dispatch({
            type: "permission.replied",
            permissionId: event.properties.requestID,
            reply: event.properties.reply,
          });
        }
        return;

      case "question.asked": {
        const request = extractQuestionRequest(event);
        if (request) {
          this.recovery.question.record(request.id, "asked");
          this.dispatch({
            type: "question.asked",
            request,
          });
        }
        return;
      }

      case "question.replied":
        if (typeof event.properties.requestID === "string") {
          this.recovery.question.record(event.properties.requestID, "settled");
          if (!Array.isArray(event.properties.answers)) return;
          this.dispatch({
            type: "question.replied",
            questionId: event.properties.requestID,
            answers: event.properties.answers as never,
          });
        }
        return;

      case "question.rejected":
        if (typeof event.properties.requestID === "string") {
          this.recovery.question.record(event.properties.requestID, "settled");
          this.dispatch({
            type: "question.rejected",
            questionId: event.properties.requestID,
          });
        }
        return;
    }

    this.dispatch({
      type: "unhandled.event",
      event: normalizeUnhandledEvent(event),
    });
  }

  private trackHistoryEvent(
    event: Parameters<typeof reduceOpenCodeThreadStateInternal>[1],
    nextState: OpenCodeThreadState = this.state,
  ) {
    const syncWindow = this.historySyncWindow;
    if (!syncWindow) return;
    switch (event.type) {
      case "session.updated":
        syncWindow.sessionChanged = true;
        break;
      case "message.updated":
        syncWindow.changedMessageIds.add(event.info.id);
        syncWindow.removedMessageIds.delete(event.info.id);
        break;
      case "message.removed":
        syncWindow.changedMessageIds.delete(event.messageId);
        syncWindow.removedMessageIds.add(event.messageId);
        break;
      case "part.updated": {
        syncWindow.changedMessageIds.add(event.messageId);
        const key = historyPartKey(event.messageId, event.part.id);
        syncWindow.changedPartIds.add(key);
        syncWindow.updatedParts.set(key, {
          messageId: event.messageId,
          part: event.part,
        });
        syncWindow.pendingDeltaBases.delete(key);
        syncWindow.removedPartIds.delete(key);
        break;
      }
      case "part.delta": {
        const key = historyPartKey(event.messageId, event.partId);
        if (nextState === this.state) {
          const update = syncWindow.updatedParts.get(key);
          const part = update?.part;
          if (
            event.field !== "text" ||
            !part ||
            (part.type !== "text" && part.type !== "reasoning")
          )
            break;
          syncWindow.pendingDeltaBases.set(
            key,
            syncWindow.pendingDeltaBases.get(key) ?? part.text,
          );
          syncWindow.updatedParts.set(key, {
            messageId: event.messageId,
            part: { ...part, text: part.text + event.delta },
          });
        }
        syncWindow.changedMessageIds.add(event.messageId);
        syncWindow.changedPartIds.add(key);
        break;
      }
      case "part.removed": {
        syncWindow.changedMessageIds.add(event.messageId);
        const before = this.state.messagesById[event.messageId]?.parts;
        const after = nextState.messagesById[event.messageId]?.parts;
        const ids =
          before && after && before.length > after.length + 1
            ? before.slice(after.length).map((part) => part.id)
            : [event.partId];
        for (const id of ids) {
          const key = historyPartKey(event.messageId, id);
          syncWindow.changedPartIds.delete(key);
          syncWindow.updatedParts.delete(key);
          syncWindow.pendingDeltaBases.delete(key);
          syncWindow.removedPartIds.add(key);
        }
        break;
      }
    }
  }

  private dispatch(
    event: Parameters<typeof reduceOpenCodeThreadStateInternal>[1],
  ) {
    const nextState = reduceOpenCodeThreadStateInternal(this.state, event);
    this.trackHistoryEvent(event, nextState);
    this.commitState(event, nextState);
  }

  private dispatchSettled(
    asked: Parameters<typeof reduceOpenCodeThreadStateInternal>[1],
    settled: Parameters<typeof reduceOpenCodeThreadStateInternal>[1],
  ) {
    const nextState = reduceOpenCodeThreadStateInternal(
      reduceOpenCodeThreadStateInternal(this.state, asked),
      settled,
    );
    this.commitState(settled, nextState);
  }

  private dispatchHistoryLoaded(
    event: Extract<OpenCodeStateEvent, { type: "history.loaded" }>,
    changedMessageIds: ReadonlySet<string>,
  ) {
    let nextState = reduceOpenCodeThreadStateInternal(this.state, event);
    let messagesById: ReturnType<typeof copyMessagesById> | null = null;
    for (const messageId of changedMessageIds) {
      const shadowParts = this.state.messagesById[messageId]?.shadowParts;
      const loaded = nextState.messagesById[messageId];
      if (!shadowParts || !loaded) continue;
      messagesById ??= copyMessagesById(nextState.messagesById);
      messagesById[messageId] = { ...loaded, shadowParts };
    }
    if (messagesById) nextState = { ...nextState, messagesById };
    this.commitState(event, nextState);
  }

  private commitState(
    event: Parameters<typeof reduceOpenCodeThreadStateInternal>[1],
    nextState: OpenCodeThreadState,
  ) {
    if (nextState === this.state) return;
    if (
      nextState.sessionStatus !== this.state.sessionStatus ||
      nextState.runState !== this.state.runState
    ) {
      this.activityRevision += 1;
    }
    this.state = nextState;
    this.childSessions.syncIndex(event);
    this.notifyListeners();
  }
}

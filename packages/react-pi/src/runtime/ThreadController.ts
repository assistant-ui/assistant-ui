/**
 * Per-thread controller: bridges Pi client events into a snapshot-authoritative
 * `PiThreadState` and exposes the imperative actions the runtime hook wires into
 * a `useExternalStoreRuntime`.
 *
 * The `PiClient` is the transport boundary (HTTP/SSE, RPC subprocess, IPC), so
 * there is no separate event-source class here. React store subscriptions stay
 * local; the controller opens live Pi events only for an explicit `connect()`
 * or operations that need a live runtime. `load()` is the cold read path and
 * seeds from `getThread`.
 *
 * Browser-safe; imports no `@earendil-works/pi-*` packages.
 */

import {
  ExportedMessageRepository,
  MessageNotSentError,
} from "@assistant-ui/react";
import type { AppendMessage, ThreadMessageLike } from "@assistant-ui/react";
import {
  bytesToBase64,
  detectImageMediaType,
  parseBase64,
  parseDataUrl,
  resolveImageMediaType,
  RunLeases,
} from "@assistant-ui/core/internal";
import {
  createPiThreadState,
  reducePiThreadState,
  removeHostUiRequest,
  type PiThreadState,
} from "./threadState";
import { errorText } from "../utils";
import { isKnownPiClientEventType } from "../eventTypes";
import { PiThreadMessageProjector } from "./messageProjection";
import {
  responseForApproval,
  responseForInterrupt,
  responseForToolApproval,
  type PiInterruptAnswer,
} from "./hostUi";
import type {
  PiClient,
  PiClientEvent,
  PiAgentMessage,
  PiHostUiResponse,
  PiImageContent,
  PiSendMessageInput,
  PiThinkingLevel,
  PiThreadSnapshot,
} from "../types";

export type PiSendOptions = {
  /** Overrides the derived behavior. While the thread is running this is
   * REQUIRED by Pi (`prompt()` throws otherwise); the controller derives a
   * `"followUp"` default from run status when omitted. */
  streamingBehavior?: "followUp" | "steer";
};

export type PiNotificationScheduler = (flush: () => void) => void;

/** `getStateSnapshot` (or `getState` where it is absent) and
 * `getMessageRepository` are read as `useSyncExternalStore` snapshots, so an
 * implementation must return a reference that changes only when a subscribed
 * channel notifies; a freshly built value per call loops React. */
export interface PiThreadControllerLike {
  getState(): PiThreadState;
  /** The state as of the last listener notification. `getState()` can run
   * ahead of it while a coalesced message frame is pending, so only this is a
   * valid `useSyncExternalStore` snapshot. Optional for backwards
   * compatibility; callers fall back to `getState()`. */
  getStateSnapshot?(): PiThreadState;
  getProjectedMessages(): readonly ThreadMessageLike[];
  getMessageRepository(): ExportedMessageRepository;
  getVersion(): number;
  connect(): () => void;
  subscribe(listener: () => void): () => void;
  subscribeMetadata(listener: () => void): () => void;
  subscribeMessages(listener: () => void): () => void;
  load(force?: boolean): Promise<void>;
  refresh(): Promise<void>;
  sendMessage(message: AppendMessage, options?: PiSendOptions): Promise<void>;
  cancel(): Promise<void>;
  /** Clear Pi's server-side queue; resolves with the cleared text so the UI
   * can restore it to the composer. */
  clearQueue(): Promise<{ steering: string[]; followUp: string[] }>;
  setModel(input: { provider: string; modelId: string }): Promise<void>;
  setThinkingLevel(level: PiThinkingLevel): Promise<void>;
  /** Answer a request by its id with a decision alone: a `confirm` takes it as
   * is, a refusal dismisses any other kind, and accepting one without its
   * option or text rejects. */
  respondToToolApproval(approvalId: string, approved: boolean): Promise<void>;
  /** Answer the host-UI request raised during a tool call, by `toolCallId`. */
  resumeToolCall(toolCallId: string, payload: unknown): Promise<void>;
  /** Answer a side-channel (free-standing) host-UI request directly. */
  respondToHostUiRequest(response: PiHostUiResponse): Promise<void>;
  dispose(): void;
}

const defaultScheduleNotify: PiNotificationScheduler = (flush) => {
  if (typeof globalThis.requestAnimationFrame === "function") {
    globalThis.requestAnimationFrame(() => flush());
    return;
  }
  setTimeout(flush, 16);
};

const notifyListeners = (listeners: Iterable<() => void>) => {
  for (const listener of listeners) {
    try {
      listener();
    } catch (error) {
      console.error("[react-pi] Listener threw an error", error);
    }
  }
};

const updateMessageRepository = (
  previous: ReturnType<typeof ExportedMessageRepository.fromArray>,
  messages: readonly ThreadMessageLike[],
  changedIndex: number,
) => {
  const prefix = previous.messages.slice(0, changedIndex);
  const suffix = ExportedMessageRepository.fromArray(
    messages.slice(changedIndex),
  ).messages;
  const first = suffix[0];
  if (first) {
    first.parentId = prefix.at(-1)?.message.id ?? null;
  }
  return { messages: [...prefix, ...suffix] };
};

/** Event types the reducer acts on. Anything else triggers a snapshot refresh
 * (forward-compat for Pi's open, module-augmented event union). */
const MESSAGE_DIRTY_EVENT_TYPES: ReadonlySet<string> = new Set([
  "snapshot",
  "agent_start",
  "agent_end",
  "agent_settled",
  "message_start",
  "message_update",
  "message_end",
  "tool_execution_update",
  "tool_execution_end",
  "extension_ui_request",
  "extension_ui_resolved",
  "error",
]);

const MESSAGE_FRAME_COALESCED_EVENT_TYPES: ReadonlySet<string> = new Set([
  "message_update",
  "tool_execution_update",
]);

const METADATA_DIRTY_EVENT_TYPES: ReadonlySet<string> = new Set([
  "snapshot",
  "agent_start",
  "agent_end",
  "agent_settled",
  "queue_update",
  "compaction_start",
  "compaction_end",
  "auto_retry_start",
  "auto_retry_end",
  "session_info_changed",
  "thinking_level_changed",
  "context_usage",
  "extension_ui_request",
  "extension_ui_resolved",
  "error",
]);

const RUN_STATE_EVENT_TYPES: ReadonlySet<string> = new Set([
  "snapshot",
  "agent_start",
  "agent_end",
  "agent_settled",
  "error",
]);

const loadImageContent = async (
  image: string,
  signal?: AbortSignal,
): Promise<PiImageContent> => {
  const response = await fetch(image, signal ? { signal } : undefined);
  if (!response.ok) {
    throw new Error(
      `Failed to load Pi image attachment: ${response.status} ${response.statusText}`,
    );
  }

  const contentType = response.headers
    .get("content-type")
    ?.split(";", 1)[0]
    ?.trim()
    .toLowerCase();
  if (
    contentType &&
    !contentType.startsWith("image/") &&
    contentType !== "application/octet-stream" &&
    contentType !== "binary/octet-stream"
  ) {
    throw new Error(
      `Pi image attachment returned unsupported content type: ${contentType}`,
    );
  }

  const data = bytesToBase64(new Uint8Array(await response.arrayBuffer()));
  if (
    (!contentType ||
      contentType === "application/octet-stream" ||
      contentType === "binary/octet-stream") &&
    !detectImageMediaType(data)
  ) {
    throw new Error(
      "Pi image attachment response does not contain image bytes",
    );
  }
  return {
    type: "image",
    mimeType: resolveImageMediaType(data, contentType),
    data,
  };
};

const sendCancelledError = new MessageNotSentError(
  "Pi send was dropped because the run was cancelled.",
);
const sendAbandonedError = new Error(
  "Pi send was dropped because the runtime was disposed.",
);
const sendQueueClearedError = new Error(
  "Pi send was removed before reaching the queue.",
);

const isSendInterruption = (error: unknown) =>
  error === sendCancelledError ||
  error === sendAbandonedError ||
  error === sendQueueClearedError;

const toImageContent = (
  image: string,
  signal?: AbortSignal,
): PiImageContent | Promise<PiImageContent> => {
  const parsed = parseDataUrl(image);
  if (parsed) {
    if (!parsed.mimeType.startsWith("image/")) {
      throw new Error(
        `Pi image attachment returned unsupported content type: ${parsed.mimeType}`,
      );
    }
    const data = parseBase64(parsed.data);
    if (data === null) {
      throw new Error("Invalid Pi image attachment source");
    }
    return {
      type: "image",
      mimeType: parsed.mimeType,
      data,
    };
  }

  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(image)?.[1]?.toLowerCase();
  if (
    scheme === "data" ||
    scheme === "http" ||
    scheme === "https" ||
    scheme === "blob"
  ) {
    return loadImageContent(image, signal);
  }

  if (scheme) {
    throw new Error(`Unsupported Pi image attachment URL scheme: ${scheme}`);
  }

  const data = parseBase64(image);
  if (data === null) {
    throw new Error("Invalid Pi image attachment source");
  }

  return {
    type: "image",
    mimeType: resolveImageMediaType(data),
    data,
  };
};

/** All content parts of an append message, with attachment parts flattened in. */
export const appendMessageParts = (message: AppendMessage) => [
  ...message.content,
  ...(message.attachments?.flatMap((a) => a.content ?? []) ?? []),
];

const readPiSendParts = (message: AppendMessage) => {
  const textChunks: string[] = [];
  const images: string[] = [];
  for (const part of appendMessageParts(message)) {
    if (part.type === "text") textChunks.push(part.text);
    else if (part.type === "image") images.push(part.image);
  }
  return { content: textChunks.join("\n\n"), images };
};

export const buildPiSendInput = (
  message: AppendMessage,
  streamingBehavior: "followUp" | "steer" | undefined,
  signal?: AbortSignal,
): PiSendMessageInput | Promise<PiSendMessageInput> => {
  const { content, images } = readPiSendParts(message);

  const createInput = (resolvedAttachments: PiImageContent[]) => ({
    content,
    ...(resolvedAttachments.length > 0
      ? { attachments: resolvedAttachments }
      : {}),
    ...(streamingBehavior ? { streamingBehavior } : {}),
  });

  if (images.length === 0) return createInput([]);

  return Promise.all(
    images.map((image) =>
      Promise.resolve().then(() => toImageContent(image, signal)),
    ),
  ).then(createInput);
};

const buildOptimisticPiSendInput = (
  message: AppendMessage,
  streamingBehavior: "followUp" | "steer" | undefined,
): PiSendMessageInput => {
  const { content, images } = readPiSendParts(message);
  return {
    content,
    ...(images.length > 0
      ? {
          attachments: images.map((image) => {
            const parsed = parseDataUrl(image);
            return {
              type: "image" as const,
              mimeType: resolveImageMediaType(image),
              data: parsed?.data ?? image,
            };
          }),
        }
      : {}),
    ...(streamingBehavior ? { streamingBehavior } : {}),
  };
};

const readSteeringIntent = (
  message: AppendMessage,
): "followUp" | "steer" | undefined => {
  const intent = message.runConfig?.custom?.["streamingBehavior"];
  return intent === "followUp" || intent === "steer" ? intent : undefined;
};

const optimisticUserMessageFromInput = (
  input: PiSendMessageInput,
): PiAgentMessage => ({
  role: "user",
  content:
    input.attachments && input.attachments.length > 0
      ? [{ type: "text", text: input.content }, ...input.attachments]
      : input.content,
  timestamp: Date.now(),
});

/** Text-only reconcile key: the echoed transcript message may carry extra
 * fields (e.g. enriched image content), so structural equality is too strict —
 * the prompt text is the stable part. */
const userContentKey = (message: PiAgentMessage): string | null => {
  if (message.role !== "user") return null;
  const content = message.content;
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return null;
  return (content as readonly { type: string; text?: string }[])
    .filter((part) => part.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("\n");
};

type OptimisticUserMessage = {
  message: PiAgentMessage;
  /** Transcript position at send time; exact echoes claim from here. */
  baseMessageCount: number;
  /** Earliest index the rewritten-prompt fallback may claim from, and where
   * the optimistic message projects. Equals the base, except past initial
   * snapshot history, which must not confirm a pre-load send through the
   * fallback. */
  fallbackFloor: number;
  awaitingSnapshot: boolean;
  /** Its run ended without an echo, so a later send's echo must not claim it
   * through the rewritten-prompt fallback. */
  settled: boolean;
};

/** Stable identity of a transcript message across snapshot rematerialization,
 * where the same message arrives as a new object. */
const transcriptMessageKey = (message: PiAgentMessage): string => {
  const content =
    userContentKey(message) ??
    JSON.stringify(
      (message as { content?: unknown }).content ??
        (message as { summary?: unknown }).summary ??
        null,
    );
  return `${message.role}\0${message.timestamp ?? ""}\0${content}`;
};

type OptimisticSend = {
  message: PiAgentMessage;
  runStateRevision: number;
  previousRunStatus: PiThreadState["runStatus"];
  previousMetadataStatus: PiThreadState["metadata"]["status"];
  previousLastError: string | undefined;
};

type PendingQueueEntry = {
  mode: "steering" | "followUp";
  content: string;
};

type PendingSend = {
  controller: AbortController;
  accepted: boolean;
  queueEntry?: PendingQueueEntry;
};

const markStateRunning = (state: PiThreadState): PiThreadState => {
  if (state.runStatus === "running" && state.metadata.status === "running") {
    return state;
  }
  return {
    ...state,
    runStatus: "running",
    lastError: undefined,
    metadata:
      state.metadata.status === "running"
        ? state.metadata
        : { ...state.metadata, status: "running" },
  };
};

export class PiThreadController implements PiThreadControllerLike {
  private state: PiThreadState;
  private stateSnapshot: PiThreadState;
  private projectedMessages: readonly ThreadMessageLike[];
  private readonly messageProjector: PiThreadMessageProjector;
  private messageRepository = ExportedMessageRepository.fromArray([]);
  private version = 0;
  private readonly allListeners = new Set<() => void>();
  private readonly metadataListeners = new Set<() => void>();
  private readonly messageListeners = new Set<() => void>();
  private connectionRetainers = 0;
  private readonly optimisticUserMessages: OptimisticUserMessage[] = [];
  /** Echoes already claimed by a send, counted by stable message key so one
   * echo cannot confirm two sends across passes or snapshot replacements
   * that rematerialize it as a new object. */
  private readonly claimedEchoCounts = new Map<string, number>();
  private readonly claimedEchoObjects = new WeakSet<PiAgentMessage>();
  private unsubscribeFromEvents: (() => void) | null = null;
  private readonly eventSubscriptionLeases = new RunLeases();
  private disconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private loadPromise: Promise<void> | null = null;
  private sendDispatchTail: Promise<void> = Promise.resolve();
  private readonly pendingSends = new Set<PendingSend>();
  private runStateRevision = 0;
  private sendAwaitingStart = false;
  private readonly runLeases = new RunLeases();
  private runStartedLocally = false;
  private messageFlushScheduled = false;
  /** Fallback sequence for snapshots without a supervisor-provided sequence. */
  private readonly localSnapshotSeq = 0;

  private readonly client: PiClient;
  private readonly threadId: string;
  private readonly options: {
    scheduleNotify?: PiNotificationScheduler;
  };

  constructor(
    client: PiClient,
    threadId: string,
    options: {
      scheduleNotify?: PiNotificationScheduler;
    } = {},
  ) {
    this.client = client;
    this.threadId = threadId;
    this.options = options;
    this.state = createPiThreadState(threadId);
    this.stateSnapshot = this.state;
    this.messageProjector = new PiThreadMessageProjector();
    this.projectedMessages = this.messageProjector.project({
      messages: this.state.messages,
      toolExecutions: this.state.toolExecutions,
      runStatus: this.state.runStatus,
      hostUiRequests: this.state.hostUiRequests,
    });
  }

  public getState() {
    return this.state;
  }

  public getStateSnapshot() {
    return this.stateSnapshot;
  }

  public getProjectedMessages() {
    return this.projectedMessages;
  }

  public getMessageRepository() {
    return this.messageRepository;
  }

  public getVersion() {
    return this.version;
  }

  public connect() {
    this.connectionRetainers += 1;
    this.ensureEventSubscription({
      includeSnapshot: this.state.loadState !== "loaded",
    });
    return () => {
      this.connectionRetainers = Math.max(0, this.connectionRetainers - 1);
      this.maybeDisconnectFromEvents();
    };
  }

  public subscribe(listener: () => void) {
    this.allListeners.add(listener);
    return () => {
      this.allListeners.delete(listener);
      this.maybeDisconnectFromEvents();
    };
  }

  public subscribeMetadata(listener: () => void) {
    this.metadataListeners.add(listener);
    return () => {
      this.metadataListeners.delete(listener);
      this.maybeDisconnectFromEvents();
    };
  }

  public subscribeMessages(listener: () => void) {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
      this.maybeDisconnectFromEvents();
    };
  }

  public dispose() {
    // React StrictMode can detach then resubscribe the same controller.
    this.clearDisconnectTimer();
    this.allListeners.clear();
    this.metadataListeners.clear();
    this.messageListeners.clear();
    this.abortPendingSends();
    this.disconnectFromEvents();
  }

  private ensureEventSubscription(options?: { includeSnapshot?: boolean }) {
    this.clearDisconnectTimer();
    if (this.unsubscribeFromEvents) return;
    const lease = this.eventSubscriptionLeases.begin();
    this.unsubscribeFromEvents = this.client.subscribe(
      this.threadId,
      (event: PiClientEvent) => {
        if (!lease.isCurrent()) return;
        if (event.threadId !== this.threadId) return;
        if (event.type === "error" && event.terminal) {
          this.disconnectFromEvents();
        }
        this.dispatch(event);
      },
      options,
    );
  }

  private disconnectFromEvents() {
    const unsubscribe = this.unsubscribeFromEvents;
    if (!unsubscribe) return;
    this.unsubscribeFromEvents = null;
    this.eventSubscriptionLeases.invalidate();
    unsubscribe();
  }

  private hasConsumers(): boolean {
    return (
      this.connectionRetainers > 0 ||
      this.allListeners.size > 0 ||
      this.metadataListeners.size > 0 ||
      this.messageListeners.size > 0
    );
  }

  private maybeDisconnectFromEvents() {
    if (this.hasConsumers()) return;
    if (this.disconnectTimer) return;
    this.disconnectTimer = setTimeout(() => {
      this.disconnectTimer = null;
      if (this.hasConsumers()) return;
      this.disconnectFromEvents();
    }, 30_000);
  }

  private clearDisconnectTimer() {
    if (!this.disconnectTimer) return;
    clearTimeout(this.disconnectTimer);
    this.disconnectTimer = null;
  }

  public async load(force = false) {
    if (this.loadPromise && !force) return this.loadPromise;

    this.setState({ ...this.state, loadState: "loading" });
    const sequenceAtStart = this.state.lastSeq;

    const request = this.client
      .getThread(this.threadId)
      .then((snapshot: PiThreadSnapshot) => {
        if (this.loadPromise !== request) return;
        this.applySnapshot(snapshot, sequenceAtStart);
      })
      .catch((error: unknown) => {
        if (this.loadPromise !== request) throw error;
        this.setState({
          ...this.state,
          loadState: "loaded",
          lastError: errorText(error),
        });
        throw error;
      })
      .finally(() => {
        if (this.loadPromise === request) this.loadPromise = null;
      });

    this.loadPromise = request;
    return request;
  }

  public refresh() {
    return this.load(true);
  }

  private refreshInBackground() {
    if (this.loadPromise) return; // a load is already in flight; avoid storms
    void this.refresh().catch(() => {
      // load() already records the error on state.
    });
  }

  public sendMessage(message: AppendMessage, options?: PiSendOptions) {
    return this.sendMessageAfter(message, options);
  }

  /** @internal */
  public async sendMessageAfter(
    message: AppendMessage,
    options?: PiSendOptions,
    beforeDispatch?: () => Promise<void>,
  ) {
    if (message.role !== "user") {
      throw new Error("Pi only supports sending user messages");
    }

    const isQueuedSend = this.state.runStatus === "running";
    const behavior =
      options?.streamingBehavior ??
      readSteeringIntent(message) ??
      (isQueuedSend ? "followUp" : undefined);

    return this.sendPreparedMessage(
      message,
      buildOptimisticPiSendInput(message, behavior),
      isQueuedSend,
      behavior,
      beforeDispatch,
    );
  }

  private beginOptimisticSend(input: PiSendMessageInput): OptimisticSend {
    const send = {
      message: optimisticUserMessageFromInput(input),
      runStateRevision: this.runStateRevision,
      previousRunStatus: this.state.runStatus,
      previousMetadataStatus: this.state.metadata.status,
      previousLastError: this.state.lastError,
    };
    this.optimisticUserMessages.push({
      message: send.message,
      baseMessageCount: this.state.messages.length,
      fallbackFloor: this.state.messages.length,
      awaitingSnapshot: this.state.loadState !== "loaded",
      settled: false,
    });
    this.sendAwaitingStart = true;
    this.setState(markStateRunning(this.state));
    this.recomputeProjectedMessagesAndNotify();
    return send;
  }

  private rollbackOptimisticSend(send: OptimisticSend, error: unknown) {
    const index = this.optimisticUserMessages.findIndex(
      (entry) => entry.message === send.message,
    );
    if (index !== -1) this.optimisticUserMessages.splice(index, 1);
    this.sendAwaitingStart = false;

    const runStateChanged = this.runStateRevision !== send.runStateRevision;

    if (isSendInterruption(error)) {
      if (!runStateChanged) {
        this.setState({
          ...this.state,
          lastError: send.previousLastError,
          runStatus: send.previousRunStatus,
          metadata: {
            ...this.state.metadata,
            status: send.previousMetadataStatus,
          },
        });
      }
    } else {
      this.setState({
        ...this.state,
        lastError: errorText(error),
        ...(runStateChanged
          ? {}
          : {
              runStatus: "failed",
              metadata: { ...this.state.metadata, status: "failed" },
            }),
      });
    }
    this.recomputeProjectedMessagesAndNotify();
  }

  private async sendPreparedMessage(
    message: AppendMessage,
    optimisticInput: PiSendMessageInput,
    isQueuedSend: boolean,
    behavior: "followUp" | "steer" | undefined,
    beforeDispatch?: () => Promise<void>,
  ) {
    this.ensureEventSubscription({
      includeSnapshot: this.state.loadState !== "loaded",
    });

    if (isQueuedSend) {
      return this.sendQueued(
        message,
        optimisticInput.content,
        behavior ?? "followUp",
        beforeDispatch,
      );
    }

    const pending = this.registerPendingSend();
    const optimisticSend = this.beginOptimisticSend(optimisticInput);

    try {
      await this.dispatchMessage(message, behavior, pending, beforeDispatch);
    } catch (error) {
      this.rollbackOptimisticSend(optimisticSend, error);
      if (error === sendAbandonedError) return;
      throw error;
    }
  }

  /** Mid-run sends land in Pi's queue, not the transcript (Pi appends the user
   * message only when the queue flushes), so the optimistic mirror goes into
   * `state.queue` — the thread stays clean and the queue UI shows it instantly.
   * The next real `queue_update` replaces the arrays wholesale and self-heals. */
  private async sendQueued(
    message: AppendMessage,
    content: string,
    behavior: "followUp" | "steer",
    beforeDispatch?: () => Promise<void>,
  ) {
    const mode = behavior === "steer" ? "steering" : "followUp";
    let promoted: OptimisticSend | undefined;
    const optimisticQueue = {
      ...this.state.queue,
      [mode]: [...this.state.queue[mode], content],
    };
    const pending = this.registerPendingSend({ mode, content });
    this.setState({ ...this.state, queue: optimisticQueue });

    try {
      await this.dispatchMessage(
        message,
        behavior,
        pending,
        beforeDispatch,
        (runIsActive) => {
          if (runIsActive) return;

          const entries = this.state.queue[mode];
          const index = entries.lastIndexOf(content);
          if (index !== -1) {
            this.setState({
              ...this.state,
              queue: {
                ...this.state.queue,
                [mode]: entries.filter((_, i) => i !== index),
              },
            });
          }
          promoted = this.beginOptimisticSend(
            buildOptimisticPiSendInput(message, undefined),
          );
        },
      );
    } catch (error) {
      const promotedSend = promoted;
      if (promotedSend) {
        this.rollbackOptimisticSend(promotedSend, error);
        if (error === sendAbandonedError || error === sendQueueClearedError) {
          return;
        }
        throw error;
      }

      if (error === sendQueueClearedError) return;

      // Roll back only while our optimistic mirror is still exactly what we
      // set. Any queue write since — a `queue_update`, a snapshot on
      // (re)connect/refresh, a clear, or a sibling send — replaces the queue
      // object, and the entry is then no longer ours to match by content:
      // removing by `lastIndexOf` could delete a surviving identical message.
      // A later `queue_update` self-heals the stale entry instead.
      const reconciled = this.state.queue !== optimisticQueue;
      const entries = this.state.queue[mode];
      const index = reconciled ? -1 : entries.lastIndexOf(content);
      this.setState({
        ...this.state,
        ...(!isSendInterruption(error)
          ? { lastError: errorText(error) }
          : undefined),
        ...(index !== -1
          ? {
              queue: {
                ...this.state.queue,
                [mode]: entries.filter((_, i) => i !== index),
              },
            }
          : {}),
      });
      if (error === sendAbandonedError) return;
      throw error;
    }
  }

  private registerPendingSend(queueEntry?: PendingQueueEntry): PendingSend {
    const pending: PendingSend = {
      controller: new AbortController(),
      accepted: false,
      ...(queueEntry ? { queueEntry } : {}),
    };
    this.pendingSends.add(pending);
    return pending;
  }

  private dispatchMessage(
    message: AppendMessage,
    behavior: "followUp" | "steer" | undefined,
    pending: PendingSend,
    beforeDispatch?: () => Promise<void>,
    onRunStateResolved?: (runIsActive: boolean) => void,
  ) {
    const abortController = pending.controller;
    const previousRequest = this.sendDispatchTail;
    const request = (async () => {
      try {
        await previousRequest.catch(() => {});
        abortController.signal.throwIfAborted();
        if (beforeDispatch) {
          await beforeDispatch();
          abortController.signal.throwIfAborted();
        }
        const input = await buildPiSendInput(
          message,
          behavior,
          abortController.signal,
        );
        abortController.signal.throwIfAborted();
        // pi-coding-agent >=0.80.8 reads streamingBehavior only while the
        // session is streaming. Keeping it covers a server still streaming
        // after the local mirror has settled; an idle session ignores it.
        onRunStateResolved?.(this.state.runStatus === "running");
        abortController.signal.throwIfAborted();
        pending.accepted = true;
        await this.client.sendMessage(this.threadId, input);
      } catch (error) {
        if (abortController.signal.aborted) {
          throw abortController.signal.reason;
        }
        throw error;
      } finally {
        this.pendingSends.delete(pending);
      }
    })();
    this.sendDispatchTail = request;
    void request.catch(() => {
      if (this.sendDispatchTail === request) {
        this.sendDispatchTail = Promise.resolve();
      }
    });
    return request;
  }

  public async clearQueue() {
    const locallyCleared = this.abortPendingQueuedSendsBeforeDispatch();
    // Snapshot the queue we are clearing. Every queue write allocates a fresh
    // object — sendQueued, the `queue_update` reducer, and a reconnect/refresh
    // snapshot (applySnapshot, even when the contents are unchanged) — so a
    // changed reference means some write landed while the request was in
    // flight, which may be a refresh rather than a newer message. Bias toward
    // skipping the local empty when it changed: leaving a stale entry is
    // self-healed by the next `queue_update`, whereas emptying could drop a
    // message the server still holds.
    const queueBefore = this.state.queue;
    const cleared = await this.client.clearQueue(this.threadId);
    // Optimistically empty the local mirror; Pi's own `queue_update` (emitted
    // by `session.clearQueue`) confirms it.
    if (
      this.state.queue === queueBefore &&
      (queueBefore.steering.length > 0 || queueBefore.followUp.length > 0)
    ) {
      this.setState({
        ...this.state,
        queue: { steering: [], followUp: [] },
      });
    }
    return {
      steering: [...cleared.steering, ...locallyCleared.steering],
      followUp: [...cleared.followUp, ...locallyCleared.followUp],
    };
  }

  public async cancel() {
    this.abortPendingSendsBeforeDispatch();
    try {
      await this.client.cancelRun(this.threadId);
    } catch (error) {
      this.setState({ ...this.state, lastError: errorText(error) });
      throw error;
    }
  }

  /** @internal */
  public captureCancel(): () => Promise<void> {
    const lease = this.runLeases.current();
    const hadQueuedPrompt =
      this.state.queue.steering.length > 0 ||
      this.state.queue.followUp.length > 0;
    return () =>
      lease.isCurrent() ||
      (hadQueuedPrompt &&
        !this.runStartedLocally &&
        this.state.runStatus === "running")
        ? this.cancel()
        : Promise.resolve();
  }

  private abortPendingSendsBeforeDispatch() {
    for (const pending of this.pendingSends) {
      if (pending.accepted) continue;
      pending.controller.abort(sendCancelledError);
    }
  }

  private abortPendingQueuedSendsBeforeDispatch() {
    const cleared: { steering: string[]; followUp: string[] } = {
      steering: [],
      followUp: [],
    };
    for (const pending of this.pendingSends) {
      if (pending.accepted || !pending.queueEntry) continue;
      cleared[pending.queueEntry.mode].push(pending.queueEntry.content);
      pending.controller.abort(sendQueueClearedError);
    }
    return cleared;
  }

  private abortPendingSends() {
    for (const pending of this.pendingSends) {
      if (pending.accepted) continue;
      pending.controller.abort(sendAbandonedError);
    }
  }

  /** @internal */
  public async applyDraftSelection(
    selection: {
      model?: { provider: string; modelId: string };
      thinkingLevel?: PiThinkingLevel;
    },
    isDisposed: () => boolean,
  ) {
    if (!selection.model && !selection.thinkingLevel) return;
    try {
      if (selection.model) {
        await this.client.setModel(this.threadId, selection.model);
        if (isDisposed()) return;
      }
      if (selection.thinkingLevel) {
        await this.client.setThinkingLevel(
          this.threadId,
          selection.thinkingLevel,
        );
        if (isDisposed()) return;
      }
    } catch (error) {
      this.setState({ ...this.state, lastError: errorText(error) });
      throw error;
    }
    await this.refresh().catch(() => {});
  }

  public async setModel(input: { provider: string; modelId: string }) {
    try {
      await this.client.setModel(this.threadId, input);
    } catch (error) {
      this.setState({ ...this.state, lastError: errorText(error) });
      throw error;
    }
    await this.refresh();
  }

  public async setThinkingLevel(level: PiThinkingLevel) {
    try {
      await this.client.setThinkingLevel(this.threadId, level);
    } catch (error) {
      this.setState({ ...this.state, lastError: errorText(error) });
      throw error;
    }
    await this.refresh();
  }

  public async respondToToolApproval(approvalId: string, approved: boolean) {
    const request = this.state.hostUiRequests.find((r) => r.id === approvalId);
    await this.respond(
      request
        ? responseForToolApproval(request, { approvalId, approved })
        : responseForApproval(approvalId, approved),
    );
  }

  public async resumeToolCall(toolCallId: string, payload: unknown) {
    const request = this.state.hostUiRequests.find(
      (r) => r.toolCallId === toolCallId,
    );
    if (!request) {
      throw new Error(
        `No pending host-UI request for tool call "${toolCallId}"`,
      );
    }
    if (request.kind === "confirm") {
      await this.respond(responseForApproval(request.id, payload === true));
    } else {
      await this.respond(
        responseForInterrupt(request.id, payload as PiInterruptAnswer),
      );
    }
  }

  public async respondToHostUiRequest(response: PiHostUiResponse) {
    await this.respond(response);
  }

  private async respond(response: PiHostUiResponse) {
    try {
      await this.client.respondToHostUiRequest(this.threadId, response);
    } catch (error) {
      this.setState({ ...this.state, lastError: errorText(error) });
      throw error;
    }
    // Optimistically clear the resolved request so the gate closes immediately.
    // Done directly (not via the reducer) because a synthetic event at the
    // current seq would be dropped by the dedup guard; the supervisor's real
    // `extension_ui_resolved` is idempotent over this removal.
    const next = removeHostUiRequest(this.state, response.requestId);
    if (next !== this.state) {
      this.setState(next);
      this.recomputeProjectedMessagesAndNotify();
    }
  }

  private applySnapshot(snapshot: PiThreadSnapshot, sequenceAtStart: number) {
    const currentSequence = this.state.lastSeq;
    // Live records stamp snapshots at handle time, so an uncontested snapshot
    // behind the request-start watermark belongs to a rebuilt record.
    const sequenceResetWhileLoading = currentSequence < sequenceAtStart;
    const responseWasOvertaken =
      currentSequence > sequenceAtStart &&
      (snapshot.seq === undefined || snapshot.seq < currentSequence);

    if (sequenceResetWhileLoading || responseWasOvertaken) {
      if (this.state.loadState !== "loaded") {
        this.setState({ ...this.state, loadState: "loaded" });
      }
      return;
    }

    this.dispatch({
      type: "snapshot",
      snapshot,
      threadId: this.threadId,
      seq: snapshot.seq ?? this.localSnapshotSeq,
    });
  }

  private dispatch(event: PiClientEvent) {
    if (event.type === "agent_start" || event.type === "agent_end") {
      this.sendAwaitingStart = false;
    } else if (event.type === "agent_settled" && this.sendAwaitingStart) {
      // Pi settles a run after its `agent_end`, so this one belongs to the
      // previous run and must not end the send that is still starting.
      if (event.seq > this.state.lastSeq) {
        this.state = { ...this.state, lastSeq: event.seq };
      }
      return;
    }

    const previousMessages = this.state.messages;
    const next = reducePiThreadState(this.state, event);
    const changed = next !== this.state;
    if (changed) {
      if (this.state.runStatus !== "running" && next.runStatus === "running") {
        this.runLeases.begin();
        this.runStartedLocally = false;
      }
      this.state = next;
      if (RUN_STATE_EVENT_TYPES.has(event.type)) {
        this.runStateRevision += 1;
      }
    }

    if (event.type === "agent_end" && event.cancelledBeforeStart === true) {
      this.optimisticUserMessages.length = 0;
    }
    if (event.type === "snapshot") {
      this.rebaseOptimisticUserMessages(previousMessages, this.state.messages);
      for (const entry of this.optimisticUserMessages) {
        if (!entry.awaitingSnapshot) continue;
        entry.awaitingSnapshot = false;
        // Snapshot history must not confirm a pre-load send through the
        // rewritten-prompt fallback, but an exact echo already in the
        // snapshot still confirms it from the base.
        entry.fallbackFloor = this.state.messages.length;
      }
    }
    this.reconcileOptimisticUserMessages();
    if (event.type === "agent_end") {
      for (const entry of this.optimisticUserMessages) entry.settled = true;
    }

    if (changed && METADATA_DIRTY_EVENT_TYPES.has(event.type)) {
      this.notifyMetadataListeners();
    }

    if (changed && MESSAGE_DIRTY_EVENT_TYPES.has(event.type)) {
      if (MESSAGE_FRAME_COALESCED_EVENT_TYPES.has(event.type)) {
        this.scheduleProjectedMessageFlush();
      } else {
        this.recomputeProjectedMessagesAndNotify();
      }
    }

    // Pi 0.80.7 emits entry_appended only for custom extension entries. Keep
    // snapshot reconciliation for other variants if Pi broadens that event.
    const needsSnapshotRefresh =
      !isKnownPiClientEventType(event.type) ||
      (event.type === "entry_appended" && event.entry?.type !== "custom");
    if (needsSnapshotRefresh) this.refreshInBackground();
  }

  private setState(next: PiThreadState) {
    if (next === this.state) return;
    if (this.state.runStatus !== "running" && next.runStatus === "running") {
      this.runLeases.begin();
      this.runStartedLocally = true;
    }
    this.state = next;
    this.notifyMetadataListeners();
  }

  private projectedInputMessages() {
    const messages = [...this.state.messages];
    const priorFloors: number[] = [];
    let lastInsertedIndex = -1;
    for (const entry of this.optimisticUserMessages) {
      const insertedBefore = priorFloors.filter(
        (floor) => floor <= entry.fallbackFloor,
      ).length;
      // Project at the fallback floor, so a pre-load send sits after the
      // snapshot history it cannot claim. Keep send order even when
      // compaction shrank the transcript below an older entry's floor,
      // which would otherwise clamp it behind a newer entry recorded
      // against the shorter transcript.
      const index = Math.min(
        Math.max(entry.fallbackFloor + insertedBefore, lastInsertedIndex + 1),
        messages.length,
      );
      messages.splice(index, 0, entry.message);
      lastInsertedIndex = index;
      priorFloors.push(entry.fallbackFloor);
    }
    return messages;
  }

  /** A snapshot replaces the transcript wholesale, so entry positions are
   * remapped through the longest common prefix/suffix of the old and new
   * transcripts. A position inside the replaced region (compaction, a
   * shrink) lands at the region's start, where its echo can still claim. */
  private rebaseOptimisticUserMessages(
    previous: readonly PiAgentMessage[],
    next: readonly PiAgentMessage[],
  ) {
    if (this.optimisticUserMessages.length === 0 || previous === next) {
      return;
    }
    const shared = Math.min(previous.length, next.length);
    let prefix = 0;
    while (
      prefix < shared &&
      transcriptMessageKey(previous[prefix]!) ===
        transcriptMessageKey(next[prefix]!)
    ) {
      prefix++;
    }
    let suffix = 0;
    while (
      suffix < shared - prefix &&
      transcriptMessageKey(previous[previous.length - 1 - suffix]!) ===
        transcriptMessageKey(next[next.length - 1 - suffix]!)
    ) {
      suffix++;
    }
    const mapIndex = (index: number) => {
      if (index <= prefix) return index;
      if (index >= previous.length - suffix) {
        return next.length - (previous.length - index);
      }
      return prefix;
    };
    for (const entry of this.optimisticUserMessages) {
      entry.baseMessageCount = mapIndex(entry.baseMessageCount);
      entry.fallbackFloor = mapIndex(entry.fallbackFloor);
    }
  }

  private reconcileOptimisticUserMessages() {
    if (this.optimisticUserMessages.length === 0) return;

    const messages = this.state.messages;
    const confirmed = new Set<OptimisticUserMessage>();
    // Occurrence ordinal of each message's stable key, so the first N
    // identical echoes stay claimed and a further identical echo can still
    // confirm its own send.
    const ordinals = new Map<string, number>();
    const ordinalOf = messages.map((message) => {
      const key = transcriptMessageKey(message);
      const ordinal = ordinals.get(key) ?? 0;
      ordinals.set(key, ordinal + 1);
      return ordinal;
    });
    // Each entry may only claim echoes from its own segment of the
    // transcript: up to the next entry's base. That keeps a settled
    // un-echoed command from claiming a later send's echo, and one echo
    // from confirming two sends.
    const claimUserMessage = (
      entry: OptimisticUserMessage,
      start: number,
      matches: (index: number) => boolean,
    ) => {
      const entryIndex = this.optimisticUserMessages.indexOf(entry);
      const segmentEnd =
        this.optimisticUserMessages[entryIndex + 1]?.baseMessageCount ??
        messages.length;
      for (
        let index = start;
        index < Math.min(segmentEnd, messages.length);
        index++
      ) {
        const message = messages[index]!;
        if (message.role !== "user") continue;
        const key = transcriptMessageKey(message);
        if (
          this.claimedEchoObjects.has(message) ||
          ordinalOf[index]! < (this.claimedEchoCounts.get(key) ?? 0)
        ) {
          continue;
        }
        if (!matches(index)) continue;
        this.claimedEchoObjects.add(message);
        this.claimedEchoCounts.set(
          key,
          (this.claimedEchoCounts.get(key) ?? 0) + 1,
        );
        confirmed.add(entry);
        return;
      }
    };

    for (const entry of this.optimisticUserMessages) {
      const key = userContentKey(entry.message);
      claimUserMessage(
        entry,
        entry.baseMessageCount,
        (index) => key !== null && userContentKey(messages[index]!) === key,
      );
    }
    // Pi can rewrite a prompt before it reaches the transcript (a skill
    // command expands into the skill body), so a new user message ahead of
    // the assistant reply confirms the send even without a text match. The
    // fallback only fires for a single unsettled send: with several in
    // flight, which send a rewritten echo belongs to is ambiguous, and a
    // settled send must never claim a later send's echo.
    const unsettled = this.optimisticUserMessages.filter(
      (entry) => !entry.settled && !confirmed.has(entry),
    );
    if (unsettled.length === 1) {
      const entry = unsettled[0]!;
      claimUserMessage(
        entry,
        entry.fallbackFloor,
        (index) =>
          !messages
            .slice(entry.fallbackFloor, index)
            .some((message) => message.role === "assistant"),
      );
    }

    if (confirmed.size === 0) return;
    const remaining = this.optimisticUserMessages.filter(
      (entry) => !confirmed.has(entry),
    );
    this.optimisticUserMessages.length = 0;
    this.optimisticUserMessages.push(...remaining);
  }

  private projectMessages() {
    return this.messageProjector.project({
      messages: this.projectedInputMessages(),
      toolExecutions: this.state.toolExecutions,
      runStatus: this.state.runStatus,
      hostUiRequests: this.state.hostUiRequests,
    });
  }

  private recomputeProjectedMessagesAndNotify() {
    const next = this.projectMessages();
    if (next === this.projectedMessages) {
      if (this.state !== this.stateSnapshot) this.publishState();
      return;
    }
    this.projectedMessages = next;
    this.messageRepository = updateMessageRepository(
      this.messageRepository,
      next,
      this.messageProjector.getChangedProjectedIndex() ?? 0,
    );
    this.notifyMessageListeners();
  }

  private scheduleProjectedMessageFlush() {
    if (this.messageFlushScheduled) return;
    this.messageFlushScheduled = true;
    const scheduleNotify = this.options.scheduleNotify ?? defaultScheduleNotify;
    scheduleNotify(() => {
      this.messageFlushScheduled = false;
      this.recomputeProjectedMessagesAndNotify();
    });
  }

  private bumpVersion() {
    this.version += 1;
  }

  /** `message_end` advances state without moving the projection, so neither
   * the metadata nor the message channel describes what changed. Publishing on
   * `all` alone reaches every state subscriber without redefining what
   * `subscribeMetadata` fires for. */
  private publishState() {
    this.stateSnapshot = this.state;
    this.bumpVersion();
    notifyListeners(this.allListeners);
  }

  private notifyMetadataListeners() {
    this.stateSnapshot = this.state;
    this.bumpVersion();
    notifyListeners(this.metadataListeners);
    notifyListeners(this.allListeners);
  }

  private notifyMessageListeners() {
    this.stateSnapshot = this.state;
    this.bumpVersion();
    notifyListeners(this.messageListeners);
    notifyListeners(this.allListeners);
  }
}

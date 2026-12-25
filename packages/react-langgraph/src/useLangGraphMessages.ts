import {
  useState,
  useCallback,
  useInsertionEffect,
  useRef,
  useMemo,
  type Dispatch,
  type SetStateAction,
} from "react";
import { generateId } from "@assistant-ui/core";
import {
  isUIMessage,
  isUIUpdate,
} from "@assistant-ui/react-langchain/converter";
import { useReplaySafeEffect } from "@assistant-ui/store/internal";
import {
  applyMessageRemoval,
  isRemoveMessage,
  LangGraphMessageAccumulator,
  REMOVE_ALL_MESSAGES,
} from "./LangGraphMessageAccumulator";
import {
  type EventType,
  type LangChainMessageTupleEvent,
  LangGraphKnownEventTypes,
  type LangGraphTupleMetadata,
  type OnMessageChunkCallback,
  type OnValuesEventCallback,
  type OnUpdatesEventCallback,
  type OnSubgraphUpdatesEventCallback,
  type OnSubgraphValuesEventCallback,
  type OnCustomEventCallback,
  type OnErrorEventCallback,
  type OnSubgraphErrorEventCallback,
  type OnInfoEventCallback,
  type OnMetadataEventCallback,
  type UIMessage,
} from "./types";
import { useAui } from "@assistant-ui/store";
import {
  abortableIterable,
  invokeUserCallback,
  isJSONValueEqual,
  openAbortableIterable,
} from "@assistant-ui/core/internal";
import { hasStreamedContent } from "./appendLangChainChunk";
import { normalizeLangGraphTupleMessage } from "./normalizeLangGraphTupleMessage";

const DEFAULT_UI_STATE_KEY = "ui";

type LangGraphEventCallbackName =
  | "onMessageChunk"
  | "onValues"
  | "onUpdates"
  | "onSubgraphValues"
  | "onSubgraphUpdates"
  | "onMetadata"
  | "onInfo"
  | "onError"
  | "onSubgraphError"
  | "onCustomEvent";

const invokeEventCallback = <TArgs extends readonly unknown[]>(
  name: LangGraphEventCallbackName,
  callback: ((...args: TArgs) => unknown) | undefined,
  ...args: TArgs
): void => {
  void invokeUserCallback("react-langgraph", name, callback, ...args);
};

const parseEventType = (
  event: string,
): { type: string; namespace: string | undefined } => {
  const pipeIndex = event.indexOf("|");
  if (pipeIndex === -1) return { type: event, namespace: undefined };
  return {
    type: event.slice(0, pipeIndex),
    namespace: event.slice(pipeIndex + 1),
  };
};

export type LangGraphCommand = {
  /** The value the interrupted node's `interrupt()` call returns, such as a string or a `{ decisions }` object. */
  resume: unknown;
};

export type LangGraphSendMessageConfig = {
  command?: LangGraphCommand;
  runConfig?: unknown;
  checkpointId?: string;
  state?: Record<string, unknown>;
};

export type LangGraphMessagesEvent<TMessage> = {
  event: EventType;
  data: TMessage[] | any;
};

export type LangGraphStreamCallback<TMessage> = (
  messages: TMessage[],
  config: LangGraphSendMessageConfig & {
    abortSignal: AbortSignal;
    initialize: () => Promise<{
      remoteId: string;
      externalId: string | undefined;
    }>;
  },
) =>
  | Promise<AsyncGenerator<LangGraphMessagesEvent<TMessage>>>
  | AsyncGenerator<LangGraphMessagesEvent<TMessage>>;

export type LangGraphInterruptState = {
  /** The id the server assigns to the interrupt; a resume of the form `{ [id]: value }` is addressed to this interrupt alone. Only a LangGraph interrupt id (32 hex characters) is used as a key; a resume for any other id is sent bare. */
  id?: string;
  value?: any;
  resumable?: boolean;
  when?: string;
  ns?: string[];
};

// Interrupts are matched by id. When any of them carries none there is nothing
// to match on, and the incoming list stands in for everything collected so far.
const mergeInterrupts = (
  current: readonly LangGraphInterruptState[],
  incoming: readonly LangGraphInterruptState[],
): readonly LangGraphInterruptState[] => {
  // An idless review uses object identity to retain decisions across reports in one run.
  if (
    current.length === 1 &&
    incoming.length === 1 &&
    !current[0]?.id &&
    !incoming[0]?.id &&
    isJSONValueEqual(current[0], incoming[0])
  )
    return current;
  const merged = new Map<string, LangGraphInterruptState>();
  for (const interrupt of [...current, ...incoming]) {
    if (interrupt?.id == null) return incoming;
    merged.set(interrupt.id, interrupt);
  }
  return [...merged.values()];
};

const ROLE_TO_TYPE: Record<string, string> = {
  user: "human",
  assistant: "ai",
  system: "system",
  tool: "tool",
};

const normalizeMessageType = <TMessage>(message: TMessage): TMessage => {
  const msg = message as Record<string, unknown>;
  if (msg.type) return message;
  const role = msg.role as string | undefined;
  if (role && role in ROLE_TO_TYPE) {
    const { role: _, ...rest } = msg;
    return { ...rest, type: ROLE_TO_TYPE[role] } as TMessage;
  }
  return message;
};

const extractMessagesFromUpdates = <TMessage>(
  data: Record<string, unknown>,
): TMessage[] => {
  // { messages: [...] } shape
  if (Array.isArray(data.messages)) {
    return (data.messages as TMessage[]).map(normalizeMessageType);
  }

  // { nodeName: { messages: [...] } } shape
  const messages: TMessage[] = [];
  for (const value of Object.values(data)) {
    if (value && typeof value === "object" && "messages" in value) {
      const nodeMessages = (value as Record<string, unknown>).messages;
      if (Array.isArray(nodeMessages)) {
        messages.push(
          ...(nodeMessages as TMessage[]).map(normalizeMessageType),
        );
      }
    }
  }
  return messages;
};

/**
 * Merge a server snapshot into the live messages following the server's own
 * order: the snapshot supplies its own content and ordering, while a message
 * the run touched wins on an id collision. A partial snapshot also preserves
 * unmatched live messages between their matched neighbours.
 */
const mergeByServerOrder = <TMessage>(
  serverMessages: TMessage[],
  currentMessages: TMessage[],
  {
    idOf,
    isRunTouched,
    keepUnmatched,
  }: {
    idOf: (message: TMessage) => string | undefined;
    isRunTouched: (message: TMessage) => boolean;
    keepUnmatched: boolean;
  },
): TMessage[] => {
  const serverIndexById = new Map<string, number>();
  serverMessages.forEach((message, index) => {
    const id = idOf(message);
    if (id !== undefined) serverIndexById.set(id, index);
  });
  const liveIds = new Set<string>();
  const runTouchedIds = new Set<string>();
  for (const message of currentMessages) {
    const id = idOf(message);
    if (id !== undefined) {
      liveIds.add(id);
      if (isRunTouched(message)) runTouchedIds.add(id);
    }
  }

  const serverIndexOf = (message: TMessage) => {
    const id = idOf(message);
    return id === undefined ? undefined : serverIndexById.get(id);
  };

  const anchorLimits = new Array<number>(currentMessages.length);
  let nextMatchedAnchor = serverMessages.length;
  for (let index = currentMessages.length - 1; index >= 0; index--) {
    anchorLimits[index] = nextMatchedAnchor;
    const message = currentMessages[index]!;
    const serverIndex = serverIndexOf(message);
    if (serverIndex !== undefined) nextMatchedAnchor = serverIndex;
  }

  const merged: TMessage[] = [];
  let cursor = 0;
  const emitServerOnlyBefore = (limit: number) => {
    for (; cursor < limit; cursor++) {
      const message = serverMessages[cursor]!;
      const id = idOf(message);
      if (
        id === undefined ||
        !liveIds.has(id) ||
        (!runTouchedIds.has(id) && serverIndexById.get(id) === cursor)
      )
        merged.push(message);
    }
  };

  currentMessages.forEach((message, index) => {
    const runTouched = isRunTouched(message);
    const matchingServerIndex = serverIndexOf(message);
    if (!runTouched && (matchingServerIndex !== undefined || !keepUnmatched))
      return;
    const serverIndex = runTouched ? matchingServerIndex : undefined;
    if (serverIndex === undefined) {
      emitServerOnlyBefore(anchorLimits[index]!);
      merged.push(message);
      return;
    }
    if (serverIndex >= cursor) {
      emitServerOnlyBefore(serverIndex);
      cursor = serverIndex + 1;
    }
    merged.push(message);
  });
  emitServerOnlyBefore(serverMessages.length);

  return merged;
};

const restoreMetadata = <TMessage extends { id?: string }>(
  metadata: Map<string, LangGraphTupleMetadata>,
  messages: readonly TMessage[],
  previous: ReadonlyMap<string, LangGraphTupleMetadata>,
) => {
  if (!previous.size) return;
  for (const { id } of messages) {
    if (!id) continue;
    const entry = previous.get(id);
    if (entry) metadata.set(id, entry);
  }
};

const removalIds = (messages: readonly { id?: string }[]) => {
  const ids = new Set<string>();
  for (const message of messages) {
    if (isRemoveMessage(message) && message.id !== undefined)
      ids.add(message.id);
  }
  return ids;
};

const snapshotMessages = <TMessage extends { id?: string }>(
  messages: TMessage[],
) =>
  messages.some(isRemoveMessage)
    ? new LangGraphMessageAccumulator<TMessage>().addMessages(messages)
    : messages;

const extractNewMessagesFromValues = <TMessage extends { id?: string }>(
  valuesMessages: TMessage[],
  accumulator: LangGraphMessageAccumulator<TMessage>,
): TMessage[] => {
  const existing = new Set(
    accumulator
      .getMessages()
      .map((m) => m.id)
      .filter((id) => id !== undefined),
  );
  return valuesMessages.filter((message) => {
    if (isRemoveMessage(message)) {
      if (message.id) applyMessageRemoval(existing, message.id);
      return true;
    }
    return Boolean(message.id && !existing.has(message.id));
  });
};

const DEFAULT_APPEND_MESSAGE = <TMessage>(
  _: TMessage | undefined,
  curr: TMessage,
) => curr;

type LangGraphMessagesOptions<TMessage> = {
  stream: LangGraphStreamCallback<TMessage>;
  appendMessage?: (prev: TMessage | undefined, curr: TMessage) => TMessage;
  /**
   * State key under which `typedUi` writes UI messages in the graph state.
   * Must match the `stateKey` option passed to `typedUi(config, { stateKey })`
   * on the server. Defaults to `"ui"`.
   */
  uiStateKey?: string;
  eventHandlers?: {
    onMessageChunk?: OnMessageChunkCallback;
    onValues?: OnValuesEventCallback;
    onUpdates?: OnUpdatesEventCallback;
    onSubgraphValues?: OnSubgraphValuesEventCallback;
    onSubgraphUpdates?: OnSubgraphUpdatesEventCallback;
    onMetadata?: OnMetadataEventCallback;
    onInfo?: OnInfoEventCallback;
    onError?: OnErrorEventCallback;
    onSubgraphError?: OnSubgraphErrorEventCallback;
    onCustomEvent?: OnCustomEventCallback;
  };
};

type LangGraphMessagesInternalOptions<TMessage> =
  LangGraphMessagesOptions<TMessage> & {
    onMessages?: (messages: TMessage[], runConfig: unknown) => void;
    onInterrupt?: (
      interrupts: readonly LangGraphInterruptState[] | undefined,
      runConfig: unknown,
      messages: readonly TMessage[],
    ) => void;
  };

const useLangGraphMessagesInternal = <TMessage extends { id?: string }>({
  stream,
  appendMessage = DEFAULT_APPEND_MESSAGE,
  onMessages,
  onInterrupt,
  eventHandlers,
  uiStateKey = DEFAULT_UI_STATE_KEY,
}: LangGraphMessagesInternalOptions<TMessage>) => {
  const [interrupts, setInterrupts] = useState<
    readonly LangGraphInterruptState[] | undefined
  >();
  const interruptsRef = useRef(interrupts);
  const [messages, _setMessages] = useState<TMessage[]>([]);
  const [values, setValues] = useState<Record<string, unknown> | undefined>();
  const messagesRef = useRef(messages);
  useInsertionEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  useInsertionEffect(() => {
    interruptsRef.current = interrupts;
  }, [interrupts]);

  const setMessagesImmediate = useCallback(
    (msgs: TMessage[] | ((current: TMessage[]) => TMessage[])) => {
      const next =
        typeof msgs === "function" ? msgs(messagesRef.current) : msgs;
      messagesRef.current = next;
      _setMessages(next);
    },
    [],
  );

  const [uiMessages, _setUIMessages] = useState<UIMessage[]>([]);
  const uiMessagesRef = useRef(uiMessages);
  useInsertionEffect(() => {
    uiMessagesRef.current = uiMessages;
  }, [uiMessages]);

  const activeAccumulatorRef = useRef<
    LangGraphMessageAccumulator<TMessage> | undefined
  >(undefined);

  const setUIMessagesImmediate = useCallback(
    (next: UIMessage[] | ((current: UIMessage[]) => UIMessage[])) => {
      const resolved =
        typeof next === "function" ? next(uiMessagesRef.current) : next;
      uiMessagesRef.current = resolved;
      _setUIMessages(resolved);
    },
    [],
  );

  const [messageMetadata, setMessageMetadata] = useState<
    Map<string, LangGraphTupleMetadata>
  >(() => new Map());
  const publishedMetadata = useRef({
    source: messageMetadata,
    snapshot: messageMetadata,
  });
  const publishMetadata = useCallback(
    (metadata: Map<string, LangGraphTupleMetadata>, id?: string) => {
      const previous = publishedMetadata.current;
      if (
        previous.source === metadata &&
        previous.snapshot.size === metadata.size &&
        (id === undefined || previous.snapshot.get(id) === metadata.get(id))
      )
        return;
      const snapshot = new Map(metadata);
      publishedMetadata.current = { source: metadata, snapshot };
      setMessageMetadata(snapshot);
    },
    [],
  );
  const replaceSnapshot = useCallback(
    (
      accumulator: LangGraphMessageAccumulator<TMessage> | undefined,
      messages: TMessage[],
      retained?: TMessage[],
    ) => {
      const next =
        accumulator?.replaceMessages(messages) ?? snapshotMessages(messages);
      const metadata =
        accumulator?.getMetadataMap() ??
        new Map<string, LangGraphTupleMetadata>();
      restoreMetadata(
        metadata,
        retained ?? next,
        publishedMetadata.current.snapshot,
      );
      if (!retained && metadata.size) {
        for (const message of messages) {
          if (isRemoveMessage(message) && message.id)
            applyMessageRemoval(metadata, message.id);
        }
      }
      setMessagesImmediate(next);
      publishMetadata(metadata);
    },
    [setMessagesImmediate, publishMetadata],
  );
  const abortControllerRef = useRef<AbortController | null>(null);

  const {
    onMessageChunk,
    onValues,
    onUpdates,
    onSubgraphValues,
    onSubgraphUpdates,
    onMetadata,
    onInfo,
    onError,
    onSubgraphError,
    onCustomEvent,
  } = useMemo(() => eventHandlers ?? {}, [eventHandlers]);

  const aui = useAui();
  const sendMessage = useCallback(
    async (
      newMessages: TMessage[],
      config: LangGraphSendMessageConfig,
      onComplete?: (finalMessages: TMessage[]) => void,
      onPreEventFailure?: () => void,
      onFirstEvent?: () => void,
    ) => {
      const abortController = new AbortController();
      abortControllerRef.current = abortController;
      let accumulator: LangGraphMessageAccumulator<TMessage> | undefined;
      const priorMetadata = publishedMetadata.current.snapshot;
      let previousMessages: TMessage[] = [];
      let submittedMessageIds = new Set<string>();
      let removedMessageIds = new Set<string>();
      let receivedEvent = false;
      let finalMessages: TMessage[] | undefined;
      try {
        // ensure all messages have an ID
        const newMessagesWithId = newMessages.map((m) =>
          m.id ? m : { ...m, id: generateId() },
        );
        previousMessages = messagesRef.current;
        submittedMessageIds = new Set(
          newMessagesWithId.flatMap((message) =>
            message.id !== undefined ? [message.id] : [],
          ),
        );
        removedMessageIds = removalIds(newMessagesWithId);

        accumulator = new LangGraphMessageAccumulator({
          initialMessages: previousMessages,
          initialUIMessages: uiMessagesRef.current,
          appendMessage,
        });
        restoreMetadata(
          accumulator.getMetadataMap(),
          previousMessages,
          priorMetadata,
        );
        activeAccumulatorRef.current = accumulator;
        setMessagesImmediate(accumulator.addMessages(newMessagesWithId));
        if (removedMessageIds.size > 0)
          publishMetadata(accumulator.getMetadataMap());

        // A stream that ignores its abortSignal can park before handing the
        // iterable over, which strands this the same way parking mid-chunk
        // strands the loop below.
        const response = await openAbortableIterable(
          stream(newMessagesWithId, {
            ...config,
            abortSignal: abortController.signal,
            initialize: async () => {
              return await aui.threadListItem.initialize();
            },
          }),
          abortController.signal,
        );
        if (!response) return;

        let hasTupleMessageEvents = false;
        let runInterrupts: readonly LangGraphInterruptState[] = [];
        let lastValuesMessages: TMessage[] | null = null;
        const updatedSinceValues = new Set<string>();
        const recordUpdate = (message: TMessage) => {
          if (!lastValuesMessages || !message.id) return;
          if (message.id === REMOVE_ALL_MESSAGES && isRemoveMessage(message)) {
            lastValuesMessages = null;
            return;
          }
          updatedSinceValues.add(message.id);
        };
        for await (const chunk of abortableIterable(
          response,
          abortController.signal,
        )) {
          // Holds even when the caller's `stream` ignores its abortSignal.
          if (abortController.signal.aborted) break;
          if (!receivedEvent) {
            receivedEvent = true;
            onFirstEvent?.();
          }
          const { type: eventType, namespace: eventNamespace } = parseEventType(
            chunk.event,
          );
          switch (eventType) {
            case LangGraphKnownEventTypes.MessagesPartial:
            case LangGraphKnownEventTypes.MessagesComplete:
              if (!Array.isArray(chunk.data)) {
                console.warn("Received invalid messages payload:", chunk.data);
                break;
              }
              onMessages?.(chunk.data, config.runConfig);
              if (lastValuesMessages) chunk.data.forEach(recordUpdate);
              setMessagesImmediate(accumulator.addMessages(chunk.data));
              publishMetadata(accumulator.getMetadataMap());
              break;
            case LangGraphKnownEventTypes.Updates: {
              if (eventNamespace) {
                invokeEventCallback(
                  "onSubgraphUpdates",
                  onSubgraphUpdates,
                  eventNamespace,
                  chunk.data,
                );
              } else {
                invokeEventCallback("onUpdates", onUpdates, chunk.data);
              }
              if (chunk.data === null || typeof chunk.data !== "object") break;
              const extracted = extractMessagesFromUpdates<TMessage>(
                chunk.data,
              );
              if (extracted.length > 0) {
                onMessages?.(extracted, config.runConfig);
                if (lastValuesMessages) extracted.forEach(recordUpdate);
                setMessagesImmediate(accumulator.addMessages(extracted));
                publishMetadata(accumulator.getMetadataMap());
              }
              // Each parallel task sends its own update, and an interrupt is
              // answered only by a later run. A top-level update that carries
              // none therefore clears what an earlier run left pending, not
              // what this run has raised; a subgraph update clears nothing.
              const updateInterrupts = chunk.data.__interrupt__;
              if (
                Array.isArray(updateInterrupts) &&
                updateInterrupts[0] !== undefined
              ) {
                runInterrupts = mergeInterrupts(
                  runInterrupts,
                  updateInterrupts,
                );
                onInterrupt?.(
                  runInterrupts,
                  config.runConfig,
                  messagesRef.current,
                );
                setInterrupts(runInterrupts);
              } else if (!eventNamespace && runInterrupts.length === 0) {
                onInterrupt?.(undefined, config.runConfig, messagesRef.current);
                setInterrupts(undefined);
              }
              break;
            }
            case LangGraphKnownEventTypes.Values:
              if (eventNamespace) {
                invokeEventCallback(
                  "onSubgraphValues",
                  onSubgraphValues,
                  eventNamespace,
                  chunk.data,
                );
                break;
              }
              invokeEventCallback("onValues", onValues, chunk.data);
              if (chunk.data === null || typeof chunk.data !== "object") break;
              setValues(chunk.data);
              if (Array.isArray(chunk.data?.messages)) {
                lastValuesMessages = snapshotMessages(chunk.data.messages);
                if (hasTupleMessageEvents) {
                  updatedSinceValues.clear();
                  const newMessages = extractNewMessagesFromValues(
                    chunk.data.messages,
                    accumulator,
                  );
                  if (newMessages.length > 0) {
                    onMessages?.(newMessages, config.runConfig);
                    setMessagesImmediate(accumulator.addMessages(newMessages));
                    publishMetadata(accumulator.getMetadataMap());
                  }
                } else {
                  onMessages?.(chunk.data.messages, config.runConfig);
                  replaceSnapshot(accumulator, chunk.data.messages);
                  lastValuesMessages = null;
                }
              }
              if (Array.isArray(chunk.data?.[uiStateKey])) {
                const valuesUIMessages = (
                  chunk.data[uiStateKey] as unknown[]
                ).filter(isUIMessage);
                setUIMessagesImmediate(
                  accumulator.replaceUIMessages(valuesUIMessages),
                );
              }
              break;
            case LangGraphKnownEventTypes.Messages: {
              const tupleData = (chunk as LangChainMessageTupleEvent).data;
              const [tupleMessage, tupleMetadata] = Array.isArray(tupleData)
                ? tupleData
                : [];
              const normalizedTupleMessage =
                normalizeLangGraphTupleMessage(tupleMessage);
              if (!normalizedTupleMessage) {
                console.warn(
                  "Received invalid messages tuple format:",
                  tupleData,
                );
                break;
              }
              hasTupleMessageEvents = true;

              const tupleMetadataWithNamespace = eventNamespace
                ? { ...tupleMetadata, namespace: eventNamespace }
                : tupleMetadata;

              if (normalizedTupleMessage.kind === "chunk") {
                invokeEventCallback(
                  "onMessageChunk",
                  onMessageChunk,
                  normalizedTupleMessage.message,
                  tupleMetadataWithNamespace ?? {},
                );
              }

              const message =
                normalizedTupleMessage.message as unknown as TMessage;
              if (
                lastValuesMessages &&
                (normalizedTupleMessage.kind === "message" ||
                  hasStreamedContent(normalizedTupleMessage.message))
              ) {
                recordUpdate(message);
              }
              const merged = accumulator.addMessageTuple(
                message,
                tupleMetadataWithNamespace,
              );
              onMessages?.([merged], config.runConfig);
              setMessagesImmediate(accumulator.getMessages());
              publishMetadata(
                accumulator.getMetadataMap(),
                message.id || merged.id,
              );
              break;
            }
            case LangGraphKnownEventTypes.Metadata:
              invokeEventCallback("onMetadata", onMetadata, chunk.data);
              break;
            case LangGraphKnownEventTypes.Info:
              invokeEventCallback("onInfo", onInfo, chunk.data);
              break;
            case LangGraphKnownEventTypes.Error: {
              invokeEventCallback("onError", onError, chunk.data);
              // namespaced errors come from subgraphs, which the parent may recover from
              if (!eventNamespace) {
                // Only the reply after the latest human message belongs to
                // this turn; a run that fails before any output has none.
                const messages = accumulator.getMessages();
                const lastHumanIndex = messages.findLastIndex(
                  (m) => m != null && "type" in m && m.type === "human",
                );
                const lastAiMessage = messages
                  .slice(lastHumanIndex + 1)
                  .findLast(
                    (m): m is TMessage & { type: string; id: string } =>
                      m != null &&
                      "type" in m &&
                      m.type === "ai" &&
                      m.id != null,
                  );
                if (lastAiMessage) {
                  const errorMessage = {
                    ...lastAiMessage,
                    status: {
                      type: "incomplete" as const,
                      reason: "error" as const,
                      error: chunk.data,
                    },
                  };
                  if (lastValuesMessages) {
                    lastValuesMessages = lastValuesMessages.map((entry) =>
                      entry.id === lastAiMessage.id
                        ? { ...entry, status: errorMessage.status }
                        : entry,
                    );
                  }
                  setMessagesImmediate(accumulator.addMessages([errorMessage]));
                }
              } else {
                invokeEventCallback(
                  "onSubgraphError",
                  onSubgraphError,
                  eventNamespace,
                  chunk.data,
                );
              }
              break;
            }
            default: {
              // push_ui_message emits ui/remove-ui events on the "custom" channel
              if (eventType === "custom" && isUIUpdate(chunk.data)) {
                setUIMessagesImmediate(accumulator.applyUIUpdate(chunk.data));
                break;
              }
              if (onCustomEvent) {
                invokeEventCallback(
                  "onCustomEvent",
                  onCustomEvent,
                  eventType,
                  chunk.data,
                );
              } else {
                console.warn(
                  "Unhandled event received:",
                  chunk.event,
                  chunk.data,
                );
              }
              break;
            }
          }
        }

        // Tuple streams defer overlapping snapshot entries until completion so an
        // aborted run keeps its partial output.
        if (lastValuesMessages && !abortController.signal.aborted) {
          const pending = lastValuesMessages.filter(
            (message) => !message.id || !updatedSinceValues.has(message.id),
          );
          setMessagesImmediate(accumulator.reconcileMessages(pending));
          publishMetadata(accumulator.getMetadataMap());
        }
      } catch (error) {
        if (
          !abortController.signal.aborted &&
          !(error instanceof Error && error.name === "AbortError")
        ) {
          if (!receivedEvent) {
            if (accumulator) {
              const previousMessagesById = new Map(
                previousMessages.flatMap((message) =>
                  message.id !== undefined
                    ? [[message.id, message] as const]
                    : [],
                ),
              );
              const rolledBackMessages = messagesRef.current.flatMap(
                (message) => {
                  const messageId = message.id;
                  if (
                    messageId === undefined ||
                    !submittedMessageIds.has(messageId)
                  )
                    return [message];
                  const previousMessage = previousMessagesById.get(messageId);
                  return previousMessage ? [previousMessage] : [];
                },
              );
              const presentIds = new Set(
                rolledBackMessages.flatMap((message) =>
                  message.id !== undefined ? [message.id] : [],
                ),
              );
              const removeAll = removedMessageIds.has(REMOVE_ALL_MESSAGES);
              const messagesToRestore = previousMessages.filter(
                (message) =>
                  (removeAll ||
                    (message.id !== undefined &&
                      removedMessageIds.has(message.id))) &&
                  (message.id === undefined
                    ? !rolledBackMessages.includes(message)
                    : !presentIds.has(message.id)),
              );
              if (messagesToRestore.length === 0) {
                setMessagesImmediate(rolledBackMessages);
              } else {
                const restoreSet = new Set(messagesToRestore);
                setMessagesImmediate(
                  mergeByServerOrder(
                    previousMessages.filter(
                      (message) =>
                        restoreSet.has(message) ||
                        (message.id !== undefined &&
                          presentIds.has(message.id)),
                    ),
                    rolledBackMessages,
                    {
                      idOf: (message) => message.id,
                      isRunTouched: () => true,
                      keepUnmatched: true,
                    },
                  ),
                );
              }
              if (
                removedMessageIds.size &&
                activeAccumulatorRef.current === accumulator
              ) {
                restoreMetadata(
                  accumulator.getMetadataMap(),
                  messagesRef.current,
                  priorMetadata,
                );
                publishMetadata(accumulator.getMetadataMap());
              }
            }
            onPreEventFailure?.();
            finalMessages = messagesRef.current;
          }
          throw error;
        }
      } finally {
        if (abortControllerRef.current === abortController) {
          abortControllerRef.current = null;
        }
        if (activeAccumulatorRef.current === accumulator) {
          activeAccumulatorRef.current = undefined;
        }
        onComplete?.(
          finalMessages ?? accumulator?.getMessages() ?? messagesRef.current,
        );
      }
    },
    [
      aui,
      publishMetadata,
      replaceSnapshot,
      setMessagesImmediate,
      setUIMessagesImmediate,
      appendMessage,
      stream,
      uiStateKey,
      onMessages,
      onInterrupt,
      onMessageChunk,
      onValues,
      onUpdates,
      onSubgraphValues,
      onSubgraphUpdates,
      onMetadata,
      onInfo,
      onError,
      onSubgraphError,
      onCustomEvent,
    ],
  );

  // Merge a load that started before the current run into what that run has
  // produced since. Anything the run touched is fresher than the snapshot, so
  // it wins on an id collision and keeps its position; the snapshot only
  // contributes history the run has never seen.
  const reconcileMessages = useCallback(
    (
      serverMessages: TMessage[],
      messagesAtLoadStart: TMessage[],
      { snapshotIsComplete = true }: { snapshotIsComplete?: boolean } = {},
    ) => {
      const accumulator = activeAccumulatorRef.current;
      const currentMessages = accumulator?.getMessages() ?? messagesRef.current;
      const baselineIds = new Set(
        messagesAtLoadStart
          .map((message) => message.id)
          .filter((id): id is string => id !== undefined),
      );
      const baselineMessages = new Set(messagesAtLoadStart);
      const isRunTouched = (message: TMessage) =>
        message.id !== undefined
          ? !baselineIds.has(message.id) || !baselineMessages.has(message)
          : !baselineMessages.has(message);

      // A removal must invalidate the old entry before the order merge collapses duplicate ids.
      const removed = removalIds(serverMessages);
      const cleared = removed.has(REMOVE_ALL_MESSAGES);
      const history = cleared
        ? serverMessages.slice(
            serverMessages.findLastIndex(
              (m) => isRemoveMessage(m) && m.id === REMOVE_ALL_MESSAGES,
            ),
          )
        : serverMessages;
      const live = removed.size
        ? new Set(currentMessages.filter(isRunTouched))
        : undefined;
      const survivesRemoval = (message: TMessage) =>
        live?.has(message) ||
        (!cleared && (!message.id || !removed.has(message.id)));
      const nextMessages = mergeByServerOrder(
        history,
        removed.size
          ? currentMessages.filter(survivesRemoval)
          : currentMessages,
        {
          idOf: (message) => message.id,
          isRunTouched,
          keepUnmatched: !snapshotIsComplete,
        },
      );
      const retained = snapshotIsComplete
        ? currentMessages.filter(isRunTouched)
        : removed.size
          ? nextMessages.filter(survivesRemoval)
          : nextMessages;
      replaceSnapshot(accumulator, nextMessages, retained);
    },
    [replaceSnapshot],
  );

  // Same load boundary as the messages: a snapshot taken before the run
  // started cannot speak for an interrupt that run has since raised.
  const reconcileInterrupts = useCallback(
    (
      serverInterrupts: readonly LangGraphInterruptState[] | undefined,
      interruptsAtLoadStart: readonly LangGraphInterruptState[] | undefined,
    ) => {
      if (interruptsRef.current !== interruptsAtLoadStart) return;
      if (serverInterrupts?.[0] === undefined) {
        onInterrupt?.(undefined, undefined, messagesRef.current);
        setInterrupts(undefined);
      } else {
        setInterrupts(serverInterrupts);
      }
    },
    [onInterrupt],
  );

  const reconcileUIMessages = useCallback(
    (
      serverMessages: UIMessage[],
      messagesAtLoadStart: UIMessage[],
      { snapshotIsComplete = true }: { snapshotIsComplete?: boolean } = {},
    ) => {
      const accumulator = activeAccumulatorRef.current;
      const currentMessages =
        accumulator?.getUIMessages() ?? uiMessagesRef.current;
      const baselineIds = new Set(
        messagesAtLoadStart.map((message) => message.id),
      );
      const baselineMessages = new Set(messagesAtLoadStart);

      const nextMessages = mergeByServerOrder(
        serverMessages.filter(isUIMessage),
        currentMessages,
        {
          idOf: (message) => message.id,
          isRunTouched: (message) =>
            !baselineIds.has(message.id) || !baselineMessages.has(message),
          keepUnmatched: !snapshotIsComplete,
        },
      );
      setUIMessagesImmediate(
        accumulator?.replaceUIMessages(nextMessages) ?? nextMessages,
      );
    },
    [setUIMessagesImmediate],
  );

  const cancel = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  useReplaySafeEffect(() => cancel, []);

  return {
    interrupts,
    interruptsRef,
    values,
    messages,
    messageMetadata,
    uiMessages,
    sendMessage,
    cancel,
    setInterrupts,
    setValues,
    setMessages: setMessagesImmediate,
    setUIMessages: setUIMessagesImmediate,
    reconcileMessages,
    reconcileUIMessages,
    reconcileInterrupts,
  };
};

export const useLangGraphMessages = <TMessage extends { id?: string }>({
  stream,
  appendMessage,
  eventHandlers,
  uiStateKey,
}: {
  stream: LangGraphStreamCallback<TMessage>;
  appendMessage?: (prev: TMessage | undefined, curr: TMessage) => TMessage;
  uiStateKey?: string;
  eventHandlers?: {
    onMessageChunk?: OnMessageChunkCallback;
    onValues?: OnValuesEventCallback;
    onUpdates?: OnUpdatesEventCallback;
    onSubgraphValues?: OnSubgraphValuesEventCallback;
    onSubgraphUpdates?: OnSubgraphUpdatesEventCallback;
    onMetadata?: OnMetadataEventCallback;
    onInfo?: OnInfoEventCallback;
    onError?: OnErrorEventCallback;
    onSubgraphError?: OnSubgraphErrorEventCallback;
    onCustomEvent?: OnCustomEventCallback;
  };
}) => {
  const {
    interrupts,
    interruptsRef,
    values,
    messages,
    messageMetadata,
    uiMessages,
    sendMessage,
    cancel,
    setInterrupts,
    setValues,
    setMessages,
    setUIMessages,
    reconcileMessages,
    reconcileUIMessages,
  } = useLangGraphMessagesInternal({
    stream,
    ...(appendMessage !== undefined && { appendMessage }),
    ...(eventHandlers !== undefined && { eventHandlers }),
    ...(uiStateKey !== undefined && { uiStateKey }),
  });
  const setInterrupt: Dispatch<
    SetStateAction<LangGraphInterruptState | undefined>
  > = useCallback(
    (next) => {
      setInterrupts((current) => {
        const first = current?.[0];
        const interrupt = typeof next === "function" ? next(first) : next;
        if (interrupt === first) return current;
        return interrupt === undefined ? undefined : [interrupt];
      });
    },
    [setInterrupts],
  );
  const reconcileInterrupt = useCallback(
    (
      serverInterrupt: LangGraphInterruptState | undefined,
      interruptAtLoadStart: LangGraphInterruptState | undefined,
    ) => {
      if (interruptsRef.current?.[0] !== interruptAtLoadStart) return;
      setInterrupt(serverInterrupt);
    },
    [interruptsRef, setInterrupt],
  );
  return {
    interrupt: interrupts?.[0],
    values,
    messages,
    messageMetadata,
    uiMessages,
    sendMessage: sendMessage as (
      newMessages: TMessage[],
      config: LangGraphSendMessageConfig,
      onComplete?: ((finalMessages: TMessage[]) => void) | undefined,
    ) => Promise<void>,
    cancel,
    setInterrupt,
    setValues,
    setMessages: setMessages as (msgs: TMessage[]) => void,
    setUIMessages: setUIMessages as (next: UIMessage[]) => void,
    reconcileMessages,
    reconcileUIMessages,
    reconcileInterrupt,
  };
};

export { useLangGraphMessagesInternal };

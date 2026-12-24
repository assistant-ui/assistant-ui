import { composerSendPayload } from "../../runtime/utils/composer-event-payload";
import type { Unsubscribe } from "../../types/unsubscribe";
import type { ThreadRuntimeEventType } from "../../runtime/interfaces/thread-runtime-core";
import type {
  CreateAppendMessage,
  ThreadListItemRuntimeBinding,
  ThreadRuntime,
} from "../../runtime/api/thread-runtime";
import { useMemo, useEffect, useCallback, type RefObject } from "react";
import { useResource, resource, withKey } from "@assistant-ui/tap";
import { liveRef } from "./liveRef";
import { createValueAccessor } from "./createValueAccessor";
import type { ClientOutput } from "@assistant-ui/store";
import {
  useAssistantEmit,
  useClientLookup,
  useClientResource,
} from "@assistant-ui/store/client";
import { ComposerClient } from "./composer-runtime-client";
import { ThreadMessageClient } from "../clients/thread-message-client";
import { submissionThreadMessage } from "../clients/submission-message";
import { MessageClient } from "./message-runtime-client";
import { ThreadSuggestions } from "../clients/suggestions";
import {
  createTaskDeriver,
  getTaskKey,
  TaskClient,
} from "../clients/thread-tasks";
import { useSubscribable } from "./useSubscribable";
import type { ThreadState } from "../scopes/thread";
import { runCleanups } from "../../subscribable/subscribable";

const useMessageClientById = ({
  runtime,
  id,
  threadIdRef,
  threadId,
  isLast,
}: {
  runtime: ThreadRuntime;
  id: string;
  threadIdRef: RefObject<string>;
  threadId: string;
  isLast: false | undefined;
}) => {
  const messageRuntime = useMemo(
    () => runtime.getMessageById(id),
    [runtime, id],
  );

  return useResource(
    MessageClient({ runtime: messageRuntime, threadIdRef, threadId, isLast }),
  );
};

const MessageClientById = resource(useMessageClientById);

// Module scope prevents stable methods and subscriptions from sharing the V8 context that holds a render's messages.
const useThreadRuntimeBinding = (
  runtime: ThreadRuntime,
  threadListItem: ThreadListItemRuntimeBinding | undefined,
  isRunning: boolean,
) => {
  const emit = useAssistantEmit();
  const itemId = useMemo(
    () => ({
      subscribe: (onChange: () => void) =>
        threadListItem?.subscribe(onChange) ?? (() => {}),
      getState: () => threadListItem?.getState().id,
    }),
    [threadListItem],
  );
  const boundId = useSubscribable(itemId);
  const threadIdRef = useMemo(
    () => liveRef(() => itemId.getState() ?? runtime.getState().threadId),
    [runtime, itemId],
  );

  useEffect(() => {
    const unsubscribers: Unsubscribe[] = [];

    const threadEvents: ThreadRuntimeEventType[] = [
      "runStart",
      "runEnd",
      "initialize",
      "modelContextUpdate",
    ];

    for (const event of threadEvents) {
      const unsubscribe = runtime.unstable_on(event, () => {
        const threadId = threadIdRef.current || "unknown";
        emit(`thread.${event}`, {
          threadId,
        });
      });
      unsubscribers.push(unsubscribe);
    }

    unsubscribers.push(
      runtime.unstable_on("historyWriteError", (payload) => {
        const threadId = threadIdRef.current || "unknown";
        // payload.error omitted: raw Error is not store-serializable; use runtime.unstable_on for it.
        emit("thread.historyWriteError", {
          threadId,
          operation: payload.operation,
          messageIds: payload.messageIds,
          message: payload.message,
        });
      }),
      runtime.unstable_on("toolApprovalAnswered", (payload) => {
        const threadId = threadIdRef.current || "unknown";
        emit("thread.toolApprovalAnswered", { threadId, ...payload });
      }),
    );

    return () => runCleanups(unsubscribers);
  }, [runtime, threadIdRef, emit]);

  const emitThreadEvent = (
    event: "thread.cancelRun" | "thread.voiceStarted",
  ) => {
    emit(event, { threadId: threadIdRef.current });
  };
  const isSuggestion = useCallback(
    (text: string) =>
      runtime
        .getState()!
        .suggestions.some((suggestion) => suggestion.prompt === text),
    [runtime],
  );

  return {
    boundId,
    threadIdRef,
    isSuggestion,
    append: (message: CreateAppendMessage) => {
      const appended: Exclude<CreateAppendMessage, string> =
        typeof message === "string"
          ? { content: [{ type: "text", text: message }] }
          : message;
      if ((appended.role ?? "user") === "user") {
        const text = appended.content
          .map((part) => (part.type === "text" ? part.text : ""))
          .join("");
        emit("composer.send", {
          threadId: threadIdRef.current,
          ...composerSendPayload(
            text.length,
            appended.attachments?.length ?? 0,
            isSuggestion(text),
          ),
        });
      }
      runtime.append(message);
    },
    cancelRun: () => {
      if (isRunning) emitThreadEvent("thread.cancelRun");
      runtime.cancelRun();
    },
    loadEarlier: () => runtime.loadEarlier(),
    connectVoice: () => {
      runtime.connectVoice();
      emitThreadEvent("thread.voiceStarted");
    },
  };
};

const createTaskAccessor =
  (
    tasks: ThreadState["tasks"],
    taskClients: ReturnType<typeof useClientLookup<ClientOutput<"task">>>,
  ): ClientOutput<"thread">["task"] =>
  (selector) => {
    if ("id" in selector) {
      const task = tasks.find((candidate) => candidate.id === selector.id);
      return taskClients.get({ key: task ? getTaskKey(task) : selector.id });
    }
    return taskClients.get(selector);
  };

const createMessageAccessor =
  (
    messages: ReturnType<typeof useClientLookup<ClientOutput<"message">>>,
  ): ClientOutput<"thread">["message"] =>
  (selector) => {
    if ("id" in selector) {
      return messages.get({ key: selector.id });
    } else {
      return messages.get(selector);
    }
  };

const useThreadClient = ({
  runtime,
  threadListItem,
}: {
  runtime: ThreadRuntime;
  threadListItem?: ThreadListItemRuntimeBinding;
}): ClientOutput<"thread"> => {
  const runtimeState = useSubscribable(runtime);
  const {
    boundId,
    threadIdRef,
    isSuggestion,
    append,
    cancelRun,
    loadEarlier,
    connectVoice,
  } = useThreadRuntimeBinding(runtime, threadListItem, runtimeState.isRunning);
  const threadId = boundId ?? runtimeState.threadId;

  const composer = useClientResource(
    ComposerClient({
      runtime: runtime.composer,
      threadIdRef,
      isSuggestion,
    }),
  );
  const suggestions = useClientResource(
    ThreadSuggestions(runtimeState.suggestions),
  );
  const taskDeriver = useMemo(() => createTaskDeriver(), []);
  const tasks = useMemo(
    () => taskDeriver(runtimeState.messages),
    [taskDeriver, runtimeState.messages],
  );
  const taskClients = useClientLookup(
    tasks.map((task) =>
      withKey(getTaskKey(task), TaskClient({ task }), [task]),
    ),
  );
  const submission = composer.state.submission;
  const inTransit = composer.state.inTransit;
  // Messages the composer sent that the runtime does not show yet render after
  // the thread's own, oldest first, so a send never leaves the conversation.
  const pending = useMemo(
    () => [...(inTransit ?? []), ...(submission ? [submission] : [])],
    [inTransit, submission],
  );
  const pendingMessages = useMemo(
    () => pending.map(submissionThreadMessage),
    [pending],
  );
  const lastIndex = runtimeState.messages.length - 1;
  const messages = useClientLookup([
    ...runtimeState.messages.map((m, index) => {
      const isLast =
        index === lastIndex && pending.length > 0 ? false : undefined;
      return withKey(
        m.id,
        MessageClientById({
          runtime,
          id: m.id,
          threadIdRef,
          threadId,
          isLast,
        }),
        [runtime, m.id, threadIdRef, threadId, isLast],
      );
    }),
    ...pending.map((row, index) =>
      withKey(
        row.id,
        ThreadMessageClient({
          message: pendingMessages[index]!,
          submission: row,
          index: runtimeState.messages.length + index,
          isLast: index === pending.length - 1,
        }),
        [
          pendingMessages[index],
          row,
          runtimeState.messages.length,
          index,
          pending.length,
        ],
      ),
    ),
  ]);

  const state = useMemo<ThreadState>(() => {
    return {
      isEmpty: messages.state.length === 0 && !runtimeState.isLoading,
      isDisabled: runtimeState.isDisabled,
      isSendDisabled: runtimeState.isSendDisabled,
      isLoading: runtimeState.isLoading,
      hasEarlier: runtimeState.hasEarlier,
      isLoadingEarlier: runtimeState.isLoadingEarlier,
      isRunning: runtimeState.isRunning,
      canResume: runtimeState.canResume ?? false,
      runState: runtimeState.runState,
      capabilities: runtimeState.capabilities,
      state: runtimeState.state,
      suggestions: runtimeState.suggestions,
      extras: runtimeState.extras,
      speech: runtimeState.speech,
      voice: runtimeState.voice,

      composer: composer.state,
      messages: messages.state,
      tasks,
    };
  }, [runtimeState, messages, composer.state, tasks]);

  return {
    getState: () => state,
    composer: createValueAccessor(composer.methods),
    suggestions: createValueAccessor(suggestions.methods),
    task: createTaskAccessor(tasks, taskClients),
    append,
    deleteMessage: runtime.deleteMessage,
    startRun: runtime.startRun,
    resumeRun: runtime.resumeRun,
    importExternalState: runtime.importExternalState,
    cancelRun,
    loadEarlier,
    getModelContext: runtime.getModelContext,
    export: runtime.export,
    import: runtime.import,
    reset: runtime.reset,
    stopSpeaking: runtime.stopSpeaking,
    connectVoice,
    disconnectVoice: runtime.disconnectVoice,
    getVoiceVolume: runtime.getVoiceVolume,
    subscribeVoiceVolume: runtime.subscribeVoiceVolume,
    muteVoice: runtime.muteVoice,
    unmuteVoice: runtime.unmuteVoice,
    message: createMessageAccessor(messages),
    __internal_getRuntime: createValueAccessor(runtime),
  };
};

export const ThreadClient = resource(useThreadClient);

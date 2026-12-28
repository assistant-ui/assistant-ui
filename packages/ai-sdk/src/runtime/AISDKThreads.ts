"use client";

import { resource, useResource, withKey } from "@assistant-ui/tap";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Chat, UIMessage } from "@ai-sdk/react";
import type { ChatTransport } from "ai";
import type { AssistantCloud } from "assistant-cloud";
import {
  InMemoryThreadList,
  RemoteThreadList,
  inMemoryThreadListTransformScopes,
} from "@assistant-ui/core/store";
import { ThreadClient } from "@assistant-ui/core/store/internal";
import { useCloudThreadListAdapter } from "@assistant-ui/core/react";
import {
  attachTransformScopes,
  useAssistantClientRef,
  useAssistantScopeEffect,
} from "@assistant-ui/store/client";
import { useAui } from "@assistant-ui/store";
import { AssistantChatTransport } from "../transport/AssistantChatTransport";
import {
  createChat,
  splitChatThreadOptions,
  useChatThread,
  type ChatThreadOptions,
} from "./useChatThread";
import { MessageRepository } from "@assistant-ui/core/internal";
import { useResourceCleanup } from "./useResourceCleanup";
import { AI_SDK_SDK } from "./sdkIdentity";

export type AISDKThreadsOptions<UI_MESSAGE extends UIMessage = UIMessage> =
  Omit<ChatThreadOptions<UI_MESSAGE>, "id" | "transport" | "messages"> & {
    /**
     * The transport threads send through. A factory is invoked once per
     * thread so each thread owns its instance. A plain
     * `AssistantChatTransport` instance is cloned per thread (its
     * assistant-ui wiring is per thread); any other transport instance is
     * shared as-is. Defaults to one `AssistantChatTransport` per thread.
     */
    transport?:
      | ChatTransport<UI_MESSAGE>
      | (() => ChatTransport<UI_MESSAGE>)
      | undefined;
    /**
     * When set, the thread list is a `RemoteThreadList` backed by this
     * assistant-cloud. Omit it to keep the in-memory list. Every visited
     * cloud thread stays mounted, so an in-flight run continues after a
     * switch and stops on delete; per-thread history loads once per thread.
     */
    cloud?: AssistantCloud | undefined;
    /**
     * Stable identity for the account or workspace owning Cloud runtime state.
     * Provide it from the first render and change it when that scope changes.
     */
    scopeId?: string | undefined;
    /**
     * Controlled thread id for the cloud list. Ignored without `cloud`.
     */
    threadId?: string | undefined;
    /**
     * With `cloud`, reports the selected thread's settled remote ID or
     * `undefined` before initialization. Changes driven by the controlled
     * `threadId` are not echoed. Ignored without `cloud`.
     */
    onThreadIdChange?: ((threadId: string | undefined) => void) | undefined;
  };

type AISDKThreadChatOptions<UI_MESSAGE extends UIMessage = UIMessage> = Omit<
  AISDKThreadsOptions<UI_MESSAGE>,
  "cloud" | "scopeId" | "threadId" | "onThreadIdChange"
>;

type ChatOptionsRef<UI_MESSAGE extends UIMessage> = {
  current: AISDKThreadChatOptions<UI_MESSAGE> | undefined;
};

type ChatEntry<UI_MESSAGE extends UIMessage> = {
  chat: Chat<UI_MESSAGE>;
  transport: ChatTransport<UI_MESSAGE>;
  repository: MessageRepository;
  optionsRef: ChatOptionsRef<UI_MESSAGE>;
};

const createChatEntry = <UI_MESSAGE extends UIMessage>(
  threadId: string,
  options: AISDKThreadChatOptions<UI_MESSAGE> | undefined,
): ChatEntry<UI_MESSAGE> => {
  const optionsRef: ChatOptionsRef<UI_MESSAGE> = { current: options };
  const { chatInit } = splitChatThreadOptions(
    options as ChatThreadOptions<UI_MESSAGE> | undefined,
  );
  const transport =
    typeof options?.transport === "function"
      ? options.transport()
      : options?.transport === undefined
        ? new AssistantChatTransport()
        : options.transport instanceof AssistantChatTransport
          ? options.transport.__internal_clone()
          : options.transport;
  return {
    chat: createChat({ ...chatInit, id: threadId, transport }, optionsRef),
    transport,
    repository: new MessageRepository(),
    optionsRef,
  };
};

const getOrCreateChatEntry = <UI_MESSAGE extends UIMessage>(
  threadId: string,
  options: AISDKThreadChatOptions<UI_MESSAGE> | undefined,
  chats: Map<string, ChatEntry<UI_MESSAGE>>,
): ChatEntry<UI_MESSAGE> => {
  const existing = chats.get(threadId);
  if (existing) return existing;
  const created = createChatEntry(threadId, options);
  chats.set(threadId, created);
  return created;
};

const useAISDKChatThread = <UI_MESSAGE extends UIMessage = UIMessage>({
  threadId,
  options,
  chats,
  cloud,
}: {
  threadId: string;
  options: AISDKThreadChatOptions<UI_MESSAGE> | undefined;
  chats: Map<string, ChatEntry<UI_MESSAGE>>;
  cloud: boolean;
}) => {
  const [owned] = useState(() =>
    cloud ? createChatEntry(threadId, options) : undefined,
  );
  const { chat, transport, repository, optionsRef } =
    owned ?? getOrCreateChatEntry(threadId, options, chats);

  useEffect(() => {
    if (cloud) optionsRef.current = options;
  });

  useEffect(() => {
    if (!cloud) return undefined;
    return () => {
      void chat.stop().catch(() => {});
    };
  }, [chat, cloud]);

  const aui = useAui();
  const fallbackItem = useMemo(
    () => ({
      initialize: async () => ({
        remoteId: threadId,
        externalId: undefined,
      }),
    }),
    [threadId],
  );
  const runtime = useChatThread(
    { ...options, transport } as ChatThreadOptions<UI_MESSAGE>,
    {
      id: threadId,
      isMainThread: true,
      getThreadListItem: () =>
        cloud
          ? aui.threadListItem.source
            ? aui.threadListItem
            : undefined
          : fallbackItem,
      chat,
      messageRepositoryInstance: repository,
      stopOnClientDestroy: false,
    },
  );

  const clientRef = useAssistantClientRef();
  useAssistantScopeEffect(
    "modelContext",
    () =>
      runtime.registerModelContextProvider(clientRef.current!.modelContext()),
    [runtime],
  );

  return useResource(ThreadClient({ runtime: runtime.thread }));
};

const AISDKChatThread = resource(useAISDKChatThread);

const useAISDKThreads = <UI_MESSAGE extends UIMessage = UIMessage>(
  options?: AISDKThreadsOptions<UI_MESSAGE>,
) => {
  const { cloud, scopeId, threadId, onThreadIdChange, ...threadOptions } =
    options ?? {};
  const [chats] = useState(() => new Map<string, ChatEntry<UI_MESSAGE>>());
  const bindCloud = cloud !== undefined;

  useEffect(() => {
    for (const { optionsRef } of chats.values()) {
      optionsRef.current = threadOptions;
    }
  });

  useResourceCleanup(true, () => {
    for (const { chat } of chats.values()) {
      void chat.stop().catch(() => {});
    }
  });

  const cloudAdapter = useCloudThreadListAdapter({
    cloud,
    scopeId,
    sdk: AI_SDK_SDK,
  });
  const clientRef = useAssistantClientRef();
  const previousCloudAdapter = useRef(bindCloud ? cloudAdapter : undefined);
  useEffect(() => {
    const previous = previousCloudAdapter.current;
    previousCloudAdapter.current = bindCloud ? cloudAdapter : undefined;
    if (!bindCloud || previous === undefined || previous === cloudAdapter)
      return;
    // Wait until RemoteThreadList commits the replacement adapter before
    // requesting its explicit reload.
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void clientRef.current!.threads.reload();
    });
    return () => {
      cancelled = true;
    };
  }, [bindCloud, clientRef, cloudAdapter]);
  const thread = (id: string) => {
    const element = AISDKChatThread({
      threadId: id,
      options: threadOptions,
      chats,
      cloud: bindCloud,
    });
    return bindCloud ? withKey(id, element) : element;
  };

  return useResource(
    bindCloud
      ? RemoteThreadList({
          adapter: cloudAdapter,
          backgroundThreads: true,
          thread,
          threadId,
          onThreadIdChange,
        })
      : InMemoryThreadList({
          thread,
          onDelete: (id) => {
            void chats
              .get(id)
              ?.chat.stop()
              .catch(() => {});
            chats.delete(id);
          },
        }),
  );
};

/**
 * `AuiConfig` entry that runs one AI SDK chat per thread. Hosts the same
 * per-thread orchestration as {@link AISDKChat} inside the client's own
 * resource tree, so it works with any `AssistantClient` host, React or not.
 * Without `cloud`, threads live in memory for the client's lifetime and keep
 * their history across switches; only the visible thread is mounted, and a
 * switched-away chat keeps streaming into its stored state until it settles
 * or the thread is deleted. With `cloud`, the list is a
 * `RemoteThreadList` with `backgroundThreads`: every visited thread stays
 * mounted with its own history, a run continues after a switch and stops on
 * delete, and a freshly created thread titles itself. Model context is
 * registered on every mounted thread.
 */
export const AISDKThreads = resource(useAISDKThreads);

attachTransformScopes(useAISDKThreads, inMemoryThreadListTransformScopes);

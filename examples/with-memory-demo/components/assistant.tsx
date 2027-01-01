"use client";

import { AssistantChatTransport, useChatRuntime } from "@assistant-ui/ai-sdk";
import {
  createLocalStorageAdapter,
  createSimpleTitleAdapter,
} from "@assistant-ui/core/react";
import {
  AssistantRuntimeProvider,
  AuiConfig,
  Suggestions,
  useRemoteThreadListRuntime,
} from "@assistant-ui/react";
import type { UIMessage } from "ai";
import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import {
  ThreadListItems,
  ThreadListNew,
  ThreadListRoot,
} from "@/components/assistant-ui/elements/thread-list.aui";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MemoryPanel } from "@/components/memory-panel";
import { getMemories, remember } from "@/lib/memory";

// Next.js also renders this component on the server, where there is no localStorage.
const inBrowser = () => typeof window !== "undefined";

const threads = createLocalStorageAdapter({
  prefix: "memory-demo:",
  storage: {
    getItem: async (key) => (inBrowser() ? localStorage.getItem(key) : null),
    setItem: async (key, value) => {
      if (inBrowser()) localStorage.setItem(key, value);
    },
    removeItem: async (key) => {
      if (inBrowser()) localStorage.removeItem(key);
    },
  },
  titleGenerator: createSimpleTitleAdapter(),
});

const transport = new AssistantChatTransport({
  api: "/api/chat",
  body: () => ({ memories: getMemories().map((chip) => chip.text) }),
});

const saveFacts = ({ message }: { message: UIMessage }) => {
  for (const part of message.parts) {
    if (part.type === "tool-remember" && "output" in part && part.output)
      remember((part.input as { facts: string[] }).facts);
  }
};

// The memory panel shows what was saved, so the thread leaves out the call.
const THREAD_COMPONENTS = { ToolGroup: () => null };

const SUGGESTIONS = [
  {
    title: "Tell it something",
    label: "I'm vegetarian and I write TypeScript.",
    prompt: "I'm vegetarian and I write TypeScript.",
  },
  {
    title: "Ask in a new thread",
    label: "What should I cook tonight?",
    prompt: "What should I cook tonight?",
  },
];

export function Assistant() {
  const runtime = useRemoteThreadListRuntime({
    adapter: threads,
    runtimeHook: function useThreadRuntime() {
      return useChatRuntime({ transport, onFinish: saveFacts });
    },
  });
  const config = AuiConfig({
    suggestions: Suggestions(SUGGESTIONS),
  });

  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <TooltipProvider>
        <div className="flex h-full flex-col sm:flex-row">
          <aside className="bg-muted/40 flex shrink-0 flex-col border-b sm:w-60 sm:border-r sm:border-b-0">
            <ThreadListRoot className="min-h-0 p-2 max-sm:flex-row max-sm:overflow-x-auto sm:flex-1 sm:overflow-y-auto">
              <ThreadListNew className="shrink-0" />
              <ThreadListItems className="max-sm:flex-row max-sm:*:w-40 max-sm:*:shrink-0" />
            </ThreadListRoot>
            <MemoryPanel />
          </aside>
          <main className="min-h-0 min-w-0 flex-1">
            <Thread components={THREAD_COMPONENTS} autoFocus={false} />
          </main>
        </div>
      </TooltipProvider>
    </AssistantRuntimeProvider>
  );
}

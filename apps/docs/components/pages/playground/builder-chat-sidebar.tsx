"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import {
  AssistantRuntimeProvider,
  ThreadPrimitive,
  ComposerPrimitive,
  MessagePrimitive,
  ErrorPrimitive,
  AuiIf,
  useAuiState,
  Tools,
  Suggestions,
} from "@assistant-ui/react";
import { useChatRuntime, AssistantChatTransport } from "@assistant-ui/ai-sdk";
import {
  lastAssistantMessageIsCompleteWithToolCalls,
  type UIMessage,
} from "ai";
import { SendHorizontal, SquareIcon } from "lucide-react";
import { createPlaygroundChatToolkit } from "@/lib/playground-chat-toolkit";
import { useAnonymousDocsCloud } from "@/runtimes/chat-runtime";
import type { PartialBuilderConfig } from "@/lib/playground-config-schema";
import { AuiConfig, useAui, AuiProvider } from "@assistant-ui/store";
import type { BuilderConfig } from "./types";
import { applyDiff, configIssue } from "@/lib/playground-config-codec";
import { anonymousSessionFetch } from "@/lib/anonymous-session-client";
import { MarkdownText } from "@/components/pages/docs/assistant/markdown";
import { TraceLine } from "@/components/shared/trace-line";

const PLAYGROUND_SUGGESTIONS = [
  {
    title: "Make it look like",
    label: "ChatGPT",
    prompt: "Make it look like ChatGPT",
  },
  {
    title: "Switch to",
    label: "dark mode",
    prompt: "Switch to dark mode with blue accents",
  },
  {
    title: "Enable all",
    label: "features",
    prompt: "Enable all features like attachments, avatars, and feedback",
  },
];

// --- Context (shares runtime between mobile sheet + desktop sidebar) ---

type PlaygroundChatContextValue = {
  runtime: ReturnType<typeof useChatRuntime>;
  aui: ReturnType<typeof useAui>;
};

const PlaygroundChatContext = createContext<PlaygroundChatContextValue | null>(
  null,
);

function usePlaygroundChat() {
  const ctx = useContext(PlaygroundChatContext);
  if (!ctx)
    throw new Error(
      "usePlaygroundChat must be used within PlaygroundChatProvider",
    );
  return ctx;
}

// --- Provider (plain context, no AssistantRuntimeProvider) ---

interface PlaygroundChatProviderProps {
  config: BuilderConfig;
  setConfig: (config: BuilderConfig) => void;
  children: ReactNode;
}

const EMPTY_CONFIG = AuiConfig({});

export function PlaygroundChatProvider({
  config,
  setConfig,
  children,
}: PlaygroundChatProviderProps) {
  const parentAui = useAui();
  const configRef = useRef(config);
  configRef.current = config;

  const onConfigUpdate = useCallback(
    (update: PartialBuilderConfig) => {
      const { customCSS, ...rest } = update;
      const merged = applyDiff(
        rest as Record<string, unknown>,
        configRef.current,
      );
      if (customCSS !== undefined) {
        merged.customCSS = customCSS
          ? [configRef.current.customCSS, customCSS].filter(Boolean).join("\n")
          : "";
      }
      // Keep the config shareable: an update the link format cannot hold is refused.
      const issue = configIssue(merged);
      if (issue) return issue;
      setConfig(merged);
      return undefined;
    },
    [setConfig],
  );

  const toolkit = useMemo(
    () => createPlaygroundChatToolkit(onConfigUpdate),
    [onConfigUpdate],
  );

  const transport = useMemo(
    () =>
      new AssistantChatTransport({
        api: "/api/playground-chat",
        fetch: anonymousSessionFetch,
        prepareSendMessagesRequest: async (options) => ({
          body: {
            ...options.body,
            messages: options.messages,
            builderConfig: configRef.current,
          },
        }),
      }),
    [],
  );

  const chatConfig = AuiConfig({
    tools: Tools({ toolkit }),
    suggestions: Suggestions(PLAYGROUND_SUGGESTIONS),
  });

  return (
    <AuiProvider extends={null} config={chatConfig}>
      <PlaygroundChatProviderInner transport={transport} parentAui={parentAui}>
        {children}
      </PlaygroundChatProviderInner>
    </AuiProvider>
  );
}

interface PlaygroundChatProviderInnerProps {
  transport: AssistantChatTransport<UIMessage>;
  parentAui: ReturnType<typeof useAui>;
  children: ReactNode;
}

function PlaygroundChatProviderInner({
  transport,
  parentAui,
  children,
}: PlaygroundChatProviderInnerProps) {
  const aui = useAui();
  const cloud = useAnonymousDocsCloud();
  const runtime = useChatRuntime({
    ...(cloud ? { cloud } : {}),
    transport,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
  });

  const value = useMemo(() => ({ runtime, aui }), [runtime, aui]);

  return (
    <PlaygroundChatContext.Provider value={value}>
      <AuiProvider extends={parentAui} config={EMPTY_CONFIG}>
        {children}
      </AuiProvider>
    </PlaygroundChatContext.Provider>
  );
}

// --- Thread UI (each mount creates its own AssistantRuntimeProvider scope) ---

export function PlaygroundChatThread({
  onRunningChange,
}: {
  onRunningChange?: (isRunning: boolean) => void;
}) {
  const { runtime, aui } = usePlaygroundChat();

  return (
    <AssistantRuntimeProvider aui={aui} runtime={runtime}>
      {onRunningChange && <RunningObserver onRunningChange={onRunningChange} />}
      <ThreadPrimitive.Root className="flex flex-1 flex-col overflow-hidden">
        <ThreadPrimitive.Viewport className="flex flex-1 scrollbar-none flex-col gap-3 overflow-y-auto px-3 pt-3">
          <AuiIf condition={(s) => s.thread.isEmpty}>
            <div className="flex flex-1 flex-col justify-end gap-2 px-1.5 pb-2">
              <p className="text-sm font-medium">
                Describe how you want your chat to look
              </p>
              <div className="flex flex-col">
                {PLAYGROUND_SUGGESTIONS.map((s) => (
                  <ThreadPrimitive.Suggestion
                    key={s.prompt}
                    prompt={s.prompt}
                    send
                    className="group hover:bg-foreground/[0.025] -mx-2 flex w-full items-baseline gap-2.5 px-2 py-2 text-left transition-colors"
                  >
                    <span
                      aria-hidden
                      className="text-muted-foreground/50 group-hover:text-foreground font-mono text-[12px] transition-colors"
                    >
                      {">"}
                    </span>
                    <span className="text-muted-foreground group-hover:text-foreground text-[13px] transition-colors">
                      {s.prompt}
                    </span>
                  </ThreadPrimitive.Suggestion>
                ))}
              </div>
            </div>
          </AuiIf>

          <ThreadPrimitive.Messages
            components={{ UserMessage, AssistantMessage }}
          />

          <ThreadPrimitive.ViewportFooter className="bg-background sticky bottom-0 mt-auto">
            <Composer />
          </ThreadPrimitive.ViewportFooter>
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

/** Bridges runtime state to the parent; resets on unmount. */
function RunningObserver({
  onRunningChange,
}: {
  onRunningChange: (isRunning: boolean) => void;
}) {
  const isRunning = useAuiState((s) => s.thread.isRunning);
  useEffect(() => {
    onRunningChange(isRunning);
    return () => onRunningChange(false);
  }, [isRunning, onRunningChange]);
  return null;
}

function Composer() {
  return (
    <ComposerPrimitive.Root className="py-2">
      <div className="border-border bg-background focus-within:border-foreground/60 rounded-lg border transition-colors">
        <ComposerPrimitive.Input asChild>
          <textarea
            placeholder="Describe a change..."
            className="placeholder:text-muted-foreground field-sizing-content max-h-32 w-full resize-none bg-transparent px-3 pt-2.5 pb-2 text-sm leading-5 focus:outline-none"
            rows={1}
          />
        </ComposerPrimitive.Input>
        <div className="flex items-center justify-end px-1.5 pb-1.5">
          <AuiIf condition={(s) => !s.thread.isRunning}>
            <ComposerPrimitive.Send
              aria-label="Send message"
              className="text-muted-foreground hover:text-foreground flex size-6 items-center justify-center rounded-md transition-colors disabled:opacity-30"
            >
              <SendHorizontal className="size-4" />
            </ComposerPrimitive.Send>
          </AuiIf>
          <AuiIf condition={(s) => s.thread.isRunning}>
            <ComposerPrimitive.Cancel
              aria-label="Stop generating"
              className="text-muted-foreground hover:text-foreground flex size-6 items-center justify-center rounded-md transition-colors"
            >
              <SquareIcon className="size-3.5 fill-current" />
            </ComposerPrimitive.Cancel>
          </AuiIf>
        </div>
      </div>
    </ComposerPrimitive.Root>
  );
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-end">
      <div className="bg-foreground/5 max-w-[85%] rounded-lg px-3 py-2 text-sm">
        <MessagePrimitive.Content />
      </div>
    </MessagePrimitive.Root>
  );
}

function AssistantText({
  text,
  status,
}: {
  text: string;
  status: { type: string };
}) {
  if (text === "" && status.type === "running") {
    return <TraceLine live label="thinking" />;
  }
  return <MarkdownText />;
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="px-3 py-2 text-sm">
      <MessagePrimitive.Parts components={{ Text: AssistantText }} />
      <MessagePrimitive.Error>
        <ErrorPrimitive.Root className="border-destructive bg-destructive/10 text-destructive dark:bg-destructive/5 mt-2 rounded-md border p-2 text-xs dark:text-red-200">
          <ErrorPrimitive.Message className="line-clamp-2" />
        </ErrorPrimitive.Root>
      </MessagePrimitive.Error>
    </MessagePrimitive.Root>
  );
}

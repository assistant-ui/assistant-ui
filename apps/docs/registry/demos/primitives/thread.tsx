"use client";

import {
  AssistantRuntimeProvider,
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAui,
  useAuiState,
  useExternalStoreRuntime,
  useLocalRuntime,
  type ChatModelAdapter,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  RotateCcwIcon,
  SquareIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  field,
  ghostButton,
  inkButton,
  paper,
  ShimmerLabel,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });

const at = (minute: number) =>
  new Date(`2026-03-02T09:${String(minute).padStart(2, "0")}:00Z`);

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-end">
      <div
        className={cn(
          field,
          "max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed",
        )}
      >
        <MessagePrimitive.Parts />
      </div>
    </MessagePrimitive.Root>
  );
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="text-[13.5px] leading-relaxed">
      <MessagePrimitive.Parts />
    </MessagePrimitive.Root>
  );
}

function Messages() {
  return (
    <ThreadPrimitive.Messages>
      {({ message }) =>
        message.role === "user" ? <UserMessage /> : <AssistantMessage />
      }
    </ThreadPrimitive.Messages>
  );
}

function Composer({ children }: { children?: ReactNode }) {
  return (
    <ComposerPrimitive.Root
      className={cn(field, "flex items-end gap-1.5 rounded-2xl p-1.5")}
    >
      <ComposerPrimitive.Input
        rows={1}
        aria-label="Message"
        placeholder="Message"
        className="placeholder:text-muted-foreground max-h-20 min-h-8 flex-1 resize-none bg-transparent px-2 py-1.5 text-[13.5px] outline-none"
      />
      {children}
      <AuiIf condition={(s) => !s.thread.isRunning}>
        <ComposerPrimitive.Send
          aria-label="Send"
          className={cn(
            inkButton,
            "flex size-8 shrink-0 items-center justify-center rounded-full disabled:opacity-30",
          )}
        >
          <ArrowUpIcon aria-hidden className="size-4" />
        </ComposerPrimitive.Send>
      </AuiIf>
      <AuiIf condition={(s) => s.thread.isRunning}>
        <ComposerPrimitive.Cancel
          aria-label="Stop"
          className={cn(
            inkButton,
            "flex size-8 shrink-0 items-center justify-center rounded-full",
          )}
        >
          <SquareIcon aria-hidden className="size-3 fill-current" />
        </ComposerPrimitive.Cancel>
      </AuiIf>
    </ComposerPrimitive.Root>
  );
}

/* Viewport: messages, empty state, footer, scroll to bottom, turn anchor */

const TOPICS = [
  [
    "What is a monorepo?",
    "One repository that holds several packages, so they share tooling and change together in one commit.",
  ],
  [
    "Why not one repo per package?",
    "Separate repos make a cross-package change into several pull requests that must land in order.",
  ],
  [
    "How do builds stay fast?",
    "A task runner caches each package's output and rebuilds only what a change touches.",
  ],
  [
    "What about versioning?",
    "Changesets record which packages a change affects, and the release bumps only those.",
  ],
  [
    "Do tests run everywhere?",
    "Only for the packages a change touches and the ones that depend on them.",
  ],
] as const;

const VIEWPORT_INITIAL: ThreadMessageLike[] = TOPICS.flatMap(
  ([question, answer], index) => [
    {
      id: `q${index}`,
      role: "user" as const,
      content: question,
      createdAt: at(index * 2),
    },
    {
      id: `a${index}`,
      role: "assistant" as const,
      content: answer,
      createdAt: at(index * 2 + 1),
    },
  ],
);

const viewportModel: ChatModelAdapter = {
  async *run({ abortSignal }) {
    const reply =
      "A workspace manifest lists the packages, and each one keeps its own package.json. Dependencies between them resolve to the local copies, so a change in one is visible in the others right away, before anything is published. The lockfile stays at the root and covers every package.";
    let text = "";
    for (const word of reply.split(/(?<= )/)) {
      await wait(50, abortSignal);
      if (abortSignal.aborted) return;
      text += word;
      yield { content: [{ type: "text", text }] };
    }
  },
};

function Reset() {
  const aui = useAui();
  const disabled = useAuiState((s) => s.thread.isRunning || s.thread.isEmpty);
  return (
    <button
      type="button"
      aria-label="Clear the thread"
      disabled={disabled}
      onClick={() => aui.thread().reset()}
      className={cn(
        ghostButton,
        "size-8 shrink-0 disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-3.5",
      )}
    >
      <RotateCcwIcon aria-hidden />
    </button>
  );
}

export function ThreadPrimitiveDemo() {
  const runtime = useLocalRuntime(viewportModel, {
    initialMessages: VIEWPORT_INITIAL,
  });
  const [anchorTop, setAnchorTop] = useState(false);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[440px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <label className="flex cursor-pointer items-center gap-2 px-4 pt-3.5 text-xs">
          <input
            type="checkbox"
            checked={anchorTop}
            onChange={(event) => setAnchorTop(event.target.checked)}
            className="accent-foreground size-3.5"
          />
          Pin each new question to the top
        </label>
        <ThreadPrimitive.Viewport
          key={anchorTop ? "top" : "bottom"}
          turnAnchor={anchorTop ? "top" : "bottom"}
          className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-3"
        >
          <AuiIf condition={(s) => s.thread.isEmpty}>
            <div className="m-auto flex flex-col items-center gap-3 text-center">
              <p className="text-[15px] font-medium">Ask about monorepos</p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {TOPICS.slice(0, 3).map(([question]) => (
                  <ThreadPrimitive.Suggestion
                    key={question}
                    prompt={question}
                    send
                    className={cn(
                      field,
                      "hover:bg-foreground/[0.07] rounded-lg px-2.5 py-1.5 text-xs transition-colors motion-reduce:transition-none",
                    )}
                  >
                    {question}
                  </ThreadPrimitive.Suggestion>
                ))}
              </div>
            </div>
          </AuiIf>
          <Messages />
          <ThreadPrimitive.ViewportFooter className="bg-background dark:bg-popover sticky bottom-0 mt-auto flex flex-col items-center pt-2 pb-4">
            <ThreadPrimitive.ScrollToBottom
              aria-label="Scroll to the latest message"
              className={cn(
                ghostButton,
                paper,
                "absolute -top-9 size-8 shadow-sm disabled:invisible [&_svg]:size-3.5",
              )}
            >
              <ArrowDownIcon aria-hidden />
            </ThreadPrimitive.ScrollToBottom>
            <div className="w-full">
              <Composer>
                <Reset />
              </Composer>
            </div>
          </ThreadPrimitive.ViewportFooter>
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

/* Load earlier: an external store that pages older messages in */

const HISTORY: ThreadMessageLike[] = Array.from({ length: 12 }, (_, index) => {
  return index % 2 === 0
    ? {
        id: `h${index}`,
        role: "user" as const,
        content: `Day ${index / 2 + 1}: what did I log?`,
        createdAt: at(index),
      }
    : {
        id: `h${index}`,
        role: "assistant" as const,
        content: `You logged ${4 + (index % 5)} km and ${6 + (index % 3)} hours of sleep.`,
        createdAt: at(index),
      };
});

const PAGE = 4;

function useEarlierRuntime() {
  const [loaded, setLoaded] = useState(PAGE);
  const messages = HISTORY.slice(-loaded);
  return useExternalStoreRuntime<ThreadMessageLike>({
    messages,
    convertMessage: (message) => message,
    hasEarlier: loaded < HISTORY.length,
    onLoadEarlier: async () => {
      await new Promise((resolve) => setTimeout(resolve, 700));
      setLoaded((count) => Math.min(HISTORY.length, count + PAGE));
    },
    onNew: async () => {},
    isSendDisabled: true,
  });
}

export function ThreadLoadEarlierPrimitiveDemo() {
  const runtime = useEarlierRuntime();
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[380px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <ThreadPrimitive.Viewport className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
          <AuiIf
            condition={(s) => s.thread.hasEarlier || s.thread.isLoadingEarlier}
          >
            <ThreadPrimitive.LoadEarlier
              className={cn(
                ghostButton,
                "self-center px-3 py-1 text-xs disabled:opacity-40",
              )}
            >
              <AuiIf condition={(s) => s.thread.isLoadingEarlier}>
                <ShimmerLabel>Loading earlier messages</ShimmerLabel>
              </AuiIf>
              <AuiIf condition={(s) => !s.thread.isLoadingEarlier}>
                Load earlier messages
              </AuiIf>
            </ThreadPrimitive.LoadEarlier>
          </AuiIf>
          <AuiIf
            condition={(s) =>
              !s.thread.hasEarlier && !s.thread.isLoadingEarlier
            }
          >
            <p className="text-muted-foreground self-center text-xs">
              Start of the conversation
            </p>
          </AuiIf>
          <Messages />
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

"use client";

import {
  AssistantModalPrimitive,
  AssistantRuntimeProvider,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAui,
  useAuiState,
  useLocalRuntime,
  type ChatModelAdapter,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import { ArrowUpIcon, ChevronDownIcon, MessageCircleIcon } from "lucide-react";
import { useRef, useState } from "react";
import {
  field,
  floating,
  ghostButton,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const PAGE_QUESTION = "Which plans include audit logs?";

const INITIAL: ThreadMessageLike[] = [
  {
    id: "u1",
    role: "user",
    content: "Can I change my plan mid-cycle?",
    createdAt: new Date("2026-03-02T09:00:00Z"),
  },
  {
    id: "a1",
    role: "assistant",
    content:
      "Yes. An upgrade starts right away and is prorated; a downgrade takes effect at the next renewal.",
    createdAt: new Date("2026-03-02T09:00:03Z"),
  },
];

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

const model: ChatModelAdapter = {
  async *run({ messages, abortSignal }) {
    const last = messages.at(-1);
    const asked =
      last?.content.find((part) => part.type === "text")?.text ?? "";
    const reply =
      asked === PAGE_QUESTION
        ? "Audit logs come with the Team and Enterprise plans. Enterprise also keeps them for a year instead of 90 days."
        : "I can answer questions about plans and billing. Try asking which plans include audit logs.";
    let text = "";
    for (const word of reply.split(/(?<= )/)) {
      await wait(30, abortSignal);
      if (abortSignal.aborted) return;
      text += word;
      yield { content: [{ type: "text", text }] };
    }
  },
};

function Thread() {
  return (
    <ThreadPrimitive.Root className="flex h-full flex-col">
      <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-4 overflow-y-auto px-3.5 pt-3.5">
        <ThreadPrimitive.Messages>
          {({ message }) =>
            message.role === "user" ? (
              <MessagePrimitive.Root className="flex justify-end">
                <div
                  className={cn(
                    field,
                    "max-w-[85%] rounded-2xl px-3 py-1.5 text-[13px] leading-relaxed",
                  )}
                >
                  <MessagePrimitive.Parts />
                </div>
              </MessagePrimitive.Root>
            ) : (
              <MessagePrimitive.Root className="text-[13px] leading-relaxed">
                <MessagePrimitive.Parts />
              </MessagePrimitive.Root>
            )
          }
        </ThreadPrimitive.Messages>
        <ThreadPrimitive.ViewportFooter className="bg-background dark:bg-popover sticky bottom-0 mt-auto pt-2 pb-3.5">
          <ComposerPrimitive.Root
            className={cn(field, "flex items-end gap-1.5 rounded-2xl p-1.5")}
          >
            <ComposerPrimitive.Input
              rows={1}
              aria-label="Message"
              placeholder="Ask about billing"
              className="placeholder:text-muted-foreground max-h-20 min-h-8 flex-1 resize-none bg-transparent px-2 py-1.5 text-[13px] outline-none"
            />
            <ComposerPrimitive.Send
              aria-label="Send"
              className={cn(
                inkButton,
                "flex size-8 shrink-0 items-center justify-center rounded-full disabled:opacity-30",
              )}
            >
              <ArrowUpIcon aria-hidden className="size-4" />
            </ComposerPrimitive.Send>
          </ComposerPrimitive.Root>
        </ThreadPrimitive.ViewportFooter>
      </ThreadPrimitive.Viewport>
    </ThreadPrimitive.Root>
  );
}

function AskFromPage() {
  const aui = useAui();
  const disabled = useAuiState((s) => s.thread.isLoading || s.thread.isRunning);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => aui.thread().append(PAGE_QUESTION)}
      className={cn(
        field,
        "hover:bg-foreground/[0.07] self-start rounded-lg px-3 py-1.5 text-[13px] transition-colors disabled:opacity-40 motion-reduce:transition-none",
      )}
    >
      Ask “{PAGE_QUESTION}”
    </button>
  );
}

export function AssistantModalPrimitiveDemo() {
  const runtime = useLocalRuntime(model, { initialMessages: INITIAL });
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(true);
  const [dismissOutside, setDismissOutside] = useState(false);
  const initialOpen = useRef(true);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div
        ref={setFrame}
        className={cn(
          paper,
          "relative isolate flex h-[460px] w-full max-w-xl flex-col gap-3 overflow-hidden rounded-[20px] p-4",
        )}
      >
        <p className="text-muted-foreground max-w-64 text-xs leading-relaxed">
          A run started from the page opens the modal. Close it first, then ask.
        </p>
        <AskFromPage />
        <label className="flex cursor-pointer items-center gap-2 self-start text-xs">
          <input
            type="checkbox"
            checked={dismissOutside}
            onChange={(event) => setDismissOutside(event.target.checked)}
            className="accent-foreground size-3.5"
          />
          Close on outside click
        </label>

        <AssistantModalPrimitive.Root open={open} onOpenChange={setOpen}>
          <AssistantModalPrimitive.Anchor className="absolute right-4 bottom-4 size-11">
            <AssistantModalPrimitive.Trigger
              aria-label="Toggle assistant"
              className={cn(
                inkButton,
                "group grid size-full place-items-center rounded-full shadow-md",
              )}
            >
              <MessageCircleIcon
                aria-hidden
                className="size-5 transition-[scale,opacity] duration-200 [grid-area:1/1] group-data-[state=open]:scale-50 group-data-[state=open]:opacity-0 motion-reduce:transition-none"
              />
              <ChevronDownIcon
                aria-hidden
                className="size-5 scale-50 opacity-0 transition-[scale,opacity] duration-200 [grid-area:1/1] group-data-[state=open]:scale-100 group-data-[state=open]:opacity-100 motion-reduce:transition-none"
              />
            </AssistantModalPrimitive.Trigger>
          </AssistantModalPrimitive.Anchor>
          <AssistantModalPrimitive.Content
            side="top"
            align="end"
            sideOffset={10}
            collisionPadding={8}
            {...(frame ? { collisionBoundary: frame } : {})}
            portalProps={{ container: frame }}
            dissmissOnInteractOutside={dismissOutside}
            onOpenAutoFocus={(event) => {
              if (initialOpen.current) event.preventDefault();
              initialOpen.current = false;
            }}
            aria-label="Assistant"
            className={cn(
              floating,
              "z-10 flex h-[300px] w-[min(320px,calc(100vw-4rem))] flex-col overflow-hidden rounded-xl shadow-lg",
              "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 origin-(--radix-popover-content-transform-origin) motion-reduce:animate-none",
            )}
          >
            <div className="flex items-center justify-between px-3.5 pt-2.5">
              <span className="text-[13px] font-medium">Billing help</span>
              <button
                type="button"
                aria-label="Close assistant"
                onClick={() => setOpen(false)}
                className={cn(ghostButton, "size-7 [&_svg]:size-3.5")}
              >
                <ChevronDownIcon aria-hidden />
              </button>
            </div>
            <div className="min-h-0 flex-1">
              <Thread />
            </div>
          </AssistantModalPrimitive.Content>
        </AssistantModalPrimitive.Root>
      </div>
    </AssistantRuntimeProvider>
  );
}

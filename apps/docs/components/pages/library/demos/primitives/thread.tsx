"use client";

import {
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import { ArrowDownIcon, ArrowUpIcon, SquareIcon } from "lucide-react";
import {
  ShimmerLabel,
  field,
  floating,
  ghostButton,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { DEMO_MESSAGES, DemoRuntimeProvider } from "./demo-runtime";

const messages: readonly ThreadMessageLike[] = [
  ...DEMO_MESSAGES,
  { role: "user", content: "Where should I save it?" },
  {
    role: "assistant",
    content:
      "Session storage is enough for a draft. Key it by thread id so each thread keeps its own text, and remove the entry once the message is sent.",
  },
  { role: "user", content: "Does that survive a page reload?" },
  {
    role: "assistant",
    content:
      "Yes. Session storage lasts for the tab, so a reload keeps the draft. Closing the tab clears it, which is usually what people expect.",
  },
];

const sendButton = cn(
  inkButton,
  "focus-visible:ring-foreground/20 focus-visible:ring-offset-background flex size-7 shrink-0 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-30",
);

export function PrimitiveThreadDemo() {
  return (
    <DemoRuntimeProvider messages={messages}>
      <ThreadPrimitive.Root className="flex h-[28rem] max-h-full w-full max-w-lg flex-col">
        <ThreadPrimitive.Viewport className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-1 pt-2">
          <AuiIf condition={(s) => s.thread.isEmpty}>
            <p className="text-muted-foreground m-auto text-sm">
              Ask about the lost draft.
            </p>
          </AuiIf>
          <ThreadPrimitive.Messages>
            {({ message }) =>
              message.role === "user" ? <UserMessage /> : <AssistantMessage />
            }
          </ThreadPrimitive.Messages>
          <ThreadPrimitive.ViewportFooter className="bg-background sticky bottom-0 mt-auto flex flex-col items-center gap-2 pb-1">
            <ThreadPrimitive.ScrollToBottom
              aria-label="Scroll to latest"
              className={cn(floating, ghostButton, "size-7 disabled:invisible")}
            >
              <ArrowDownIcon className="size-3.5" />
            </ThreadPrimitive.ScrollToBottom>
            <Composer />
          </ThreadPrimitive.ViewportFooter>
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </DemoRuntimeProvider>
  );
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-end">
      <div
        className={cn(
          field,
          "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
        )}
      >
        <MessagePrimitive.Parts />
      </div>
    </MessagePrimitive.Root>
  );
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="text-sm leading-relaxed">
      <AuiIf
        condition={(s) =>
          s.message.status?.type === "running" && s.message.parts.length === 0
        }
      >
        <ShimmerLabel className="text-muted-foreground">Thinking</ShimmerLabel>
      </AuiIf>
      <MessagePrimitive.Parts />
    </MessagePrimitive.Root>
  );
}

function Composer() {
  return (
    <ComposerPrimitive.Root
      className={cn(
        paper,
        "focus-within:border-foreground/20 flex w-full items-end gap-2 rounded-2xl p-2 ps-3.5",
      )}
    >
      <ComposerPrimitive.Input
        placeholder="Ask about the draft"
        aria-label="Message"
        className="placeholder:text-muted-foreground max-h-32 min-h-7 flex-1 resize-none bg-transparent py-1 text-sm leading-relaxed outline-none"
      />
      <AuiIf condition={(s) => !s.thread.isRunning}>
        <ComposerPrimitive.Send aria-label="Send" className={sendButton}>
          <ArrowUpIcon className="size-4" />
        </ComposerPrimitive.Send>
      </AuiIf>
      <AuiIf condition={(s) => s.thread.isRunning}>
        <ComposerPrimitive.Cancel aria-label="Stop" className={sendButton}>
          <SquareIcon className="size-2.5 fill-current" />
        </ComposerPrimitive.Cancel>
      </AuiIf>
    </ComposerPrimitive.Root>
  );
}

"use client";

import {
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  SelectionToolbarPrimitive,
  ThreadPrimitive,
} from "@assistant-ui/react";
import { ArrowUpIcon, QuoteIcon, SquareIcon, XIcon } from "lucide-react";
import {
  field,
  floating,
  ghostButton,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { DRAFT_QUESTION, DemoRuntimeProvider } from "./demo-runtime";

const replies = [
  "Session storage lasts for the tab, so a reload keeps the draft and closing the tab clears it. That matches what people expect from a draft.",
  "Read it back in the composer's first render, before any effect runs, so the restored text never flashes in.",
];

const sendButton = cn(
  inkButton,
  "focus-visible:ring-foreground/20 focus-visible:ring-offset-background flex size-7 shrink-0 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-30",
);

export function PrimitiveSelectionToolbarDemo() {
  return (
    <DemoRuntimeProvider
      messages={[
        {
          role: "user",
          content: DRAFT_QUESTION,
        },
        {
          role: "assistant",
          content:
            "Switching threads unmounts the composer, and its text goes with it. Save the draft to session storage under the thread id, then read it back when the composer mounts again.",
        },
      ]}
      replies={replies}
    >
      <ThreadPrimitive.Root className="flex w-full max-w-lg flex-col gap-4">
        <ThreadPrimitive.Viewport className="flex max-h-80 flex-col gap-5 overflow-y-auto">
          <ThreadPrimitive.Messages>
            {({ message }) =>
              message.role === "user" ? <UserMessage /> : <AssistantMessage />
            }
          </ThreadPrimitive.Messages>
        </ThreadPrimitive.Viewport>
        <SelectionToolbarPrimitive.Root
          className={cn(
            floating,
            "flex items-center rounded-full p-0.5 shadow-sm",
          )}
        >
          <SelectionToolbarPrimitive.Quote
            className={cn(ghostButton, "h-7 gap-1.5 px-3 text-xs")}
          >
            <QuoteIcon className="size-3.5" />
            Quote
          </SelectionToolbarPrimitive.Quote>
        </SelectionToolbarPrimitive.Root>
        <p className="text-muted-foreground px-1 text-xs">
          Select words in the reply to quote them.
        </p>
        <ComposerPrimitive.Root
          className={cn(
            paper,
            "focus-within:border-foreground/20 flex flex-col gap-2 rounded-2xl p-2",
          )}
        >
          <ComposerPrimitive.Quote
            className={cn(
              field,
              "text-muted-foreground flex items-start gap-2 rounded-xl py-1.5 ps-3 pe-1.5 text-[13px]",
            )}
          >
            <QuoteIcon className="mt-0.5 size-3.5 shrink-0" />
            <ComposerPrimitive.QuoteText className="line-clamp-2 flex-1" />
            <ComposerPrimitive.QuoteDismiss
              aria-label="Remove quote"
              className={cn(ghostButton, "size-5 shrink-0")}
            >
              <XIcon className="size-3" />
            </ComposerPrimitive.QuoteDismiss>
          </ComposerPrimitive.Quote>
          <div className="flex items-end gap-2 ps-1.5">
            <ComposerPrimitive.Input
              placeholder="Reply to the quote"
              aria-label="Message"
              className="placeholder:text-muted-foreground max-h-32 min-h-7 flex-1 resize-none bg-transparent py-1 text-sm leading-relaxed outline-none"
            />
            <AuiIf condition={(s) => !s.thread.isRunning}>
              <ComposerPrimitive.Send aria-label="Send" className={sendButton}>
                <ArrowUpIcon className="size-4" />
              </ComposerPrimitive.Send>
            </AuiIf>
            <AuiIf condition={(s) => s.thread.isRunning}>
              <ComposerPrimitive.Cancel
                aria-label="Stop"
                className={sendButton}
              >
                <SquareIcon className="size-2.5 fill-current" />
              </ComposerPrimitive.Cancel>
            </AuiIf>
          </div>
        </ComposerPrimitive.Root>
      </ThreadPrimitive.Root>
    </DemoRuntimeProvider>
  );
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex flex-col items-end gap-1.5">
      <MessagePrimitive.Quote>
        {({ text }) => (
          <blockquote className="border-border text-muted-foreground max-w-[85%] border-s-2 ps-2.5 text-[13px]">
            {text}
          </blockquote>
        )}
      </MessagePrimitive.Quote>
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
      <MessagePrimitive.Parts />
    </MessagePrimitive.Root>
  );
}

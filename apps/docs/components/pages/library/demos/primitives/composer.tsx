"use client";

import {
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
} from "@assistant-ui/react";
import { ArrowUpIcon, SquareIcon } from "lucide-react";
import {
  field,
  inkButton,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { DemoRuntimeProvider } from "./demo-runtime";

const sendButton = cn(
  inkButton,
  "focus-visible:ring-foreground/20 focus-visible:ring-offset-background flex size-7 shrink-0 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-30",
);

export function PrimitiveComposerDemo() {
  return (
    <DemoRuntimeProvider messages={[]}>
      <ThreadPrimitive.Root className="flex w-full max-w-lg flex-col gap-4">
        <AuiIf condition={(s) => !s.thread.isEmpty}>
          <ThreadPrimitive.Viewport className="flex max-h-72 flex-col gap-5 overflow-y-auto">
            <ThreadPrimitive.Messages>
              {({ message }) =>
                message.role === "user" ? <UserMessage /> : <AssistantMessage />
              }
            </ThreadPrimitive.Messages>
          </ThreadPrimitive.Viewport>
        </AuiIf>
        <ComposerPrimitive.Root
          className={cn(
            paper,
            "focus-within:border-foreground/20 flex flex-col gap-1 rounded-2xl p-2",
          )}
        >
          <ComposerPrimitive.Input
            placeholder="Describe the lost draft"
            aria-label="Message"
            className="placeholder:text-muted-foreground max-h-40 min-h-14 resize-none bg-transparent px-1.5 py-1 text-sm leading-relaxed outline-none"
          />
          <div className="flex items-center justify-between gap-2 ps-1.5">
            <span className={cn(mono, "text-muted-foreground")}>
              Enter to send, Shift+Enter for a new line
            </span>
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
      <MessagePrimitive.Parts />
    </MessagePrimitive.Root>
  );
}

"use client";

import {
  ActionBarPrimitive,
  AuiIf,
  ComposerPrimitive,
  ErrorPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import {
  ArrowUpIcon,
  CircleAlertIcon,
  RefreshCwIcon,
  SquareIcon,
} from "lucide-react";
import {
  field,
  ghostButton,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { DRAFT_QUESTION, DemoRuntimeProvider } from "./demo-runtime";

const messages: readonly ThreadMessageLike[] = [
  { role: "user", content: DRAFT_QUESTION },
  {
    role: "assistant",
    content: "Checking the draft store",
    status: {
      type: "incomplete",
      reason: "error",
      error: "The connection dropped before the reply finished.",
    },
  },
];

/** Every second run fails, so a retry works and the next message fails again. */
const failOddRuns = (run: number) => run % 2 === 1;

const sendButton = cn(
  inkButton,
  "focus-visible:ring-foreground/20 focus-visible:ring-offset-background flex size-7 shrink-0 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-30",
);

export function PrimitiveErrorDemo() {
  return (
    <DemoRuntimeProvider messages={messages} fail={failOddRuns}>
      <ThreadPrimitive.Root className="flex w-full max-w-lg flex-col gap-5">
        <ThreadPrimitive.Messages>
          {({ message }) =>
            message.role === "user" ? <UserMessage /> : <AssistantMessage />
          }
        </ThreadPrimitive.Messages>
        <Composer />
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
    <MessagePrimitive.Root className="flex flex-col gap-2 text-sm leading-relaxed">
      <MessagePrimitive.Parts />
      <MessagePrimitive.Error>
        <ErrorPrimitive.Root className="border-destructive/20 bg-destructive/5 flex items-start gap-2.5 rounded-xl border py-2 ps-3 pe-2">
          <CircleAlertIcon className="text-destructive mt-0.5 size-4 shrink-0" />
          <ErrorPrimitive.Message className="text-destructive flex-1 py-px text-sm" />
          <ActionBarPrimitive.Reload
            className={cn(
              ghostButton,
              "text-foreground h-6 shrink-0 gap-1.5 px-2.5 text-xs",
            )}
          >
            <RefreshCwIcon className="size-3" />
            Retry
          </ActionBarPrimitive.Reload>
        </ErrorPrimitive.Root>
      </MessagePrimitive.Error>
    </MessagePrimitive.Root>
  );
}

function Composer() {
  return (
    <ComposerPrimitive.Root
      className={cn(
        paper,
        "focus-within:border-foreground/20 flex items-end gap-2 rounded-2xl p-2 ps-3.5",
      )}
    >
      <ComposerPrimitive.Input
        placeholder="Send another message"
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

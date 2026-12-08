"use client";

import {
  AttachmentPrimitive,
  AuiIf,
  ComposerPrimitive,
  MessagePartPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAuiState,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import { ArrowUpIcon, SquareIcon } from "lucide-react";
import {
  ShimmerLabel,
  field,
  inkButton,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { DemoRuntimeProvider } from "./demo-runtime";

const messages: readonly ThreadMessageLike[] = [
  {
    role: "user",
    content: "Why does my draft disappear?",
    attachments: [
      {
        id: "composer-file",
        type: "document",
        name: "composer.tsx",
        contentType: "text/plain",
        status: { type: "complete" },
        content: [],
      },
    ],
  },
  {
    role: "assistant",
    content:
      "Switching threads unmounts the composer. Save the text and restore it on open.",
  },
];

const sendButton = cn(
  inkButton,
  "focus-visible:ring-foreground/20 focus-visible:ring-offset-background flex size-7 shrink-0 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-30",
);

const timeFormat = new Intl.DateTimeFormat("en", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

export function PrimitiveMessageDemo() {
  return (
    <DemoRuntimeProvider messages={messages}>
      <ThreadPrimitive.Root className="flex w-full max-w-lg flex-col gap-3">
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

function Meta({ label }: { label: string }) {
  const createdAt = useAuiState((s) => s.message.createdAt);
  return (
    <span className={cn(mono, "text-muted-foreground")}>
      {label} · <time>{timeFormat.format(createdAt)}</time>
    </span>
  );
}

function Text() {
  return (
    <p className="whitespace-pre-wrap">
      <MessagePartPrimitive.Text />
    </p>
  );
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex flex-col items-end gap-1.5">
      <MessagePrimitive.Attachments>
        {() => (
          <AttachmentPrimitive.Root
            className={cn(
              field,
              "flex items-center gap-2 rounded-xl py-1 ps-1 pe-3 text-[13px]",
            )}
          >
            <AttachmentPrimitive.unstable_Thumb
              className={cn(
                paper,
                mono,
                "text-muted-foreground flex size-7 items-center justify-center rounded-lg",
              )}
            />
            <AttachmentPrimitive.Name />
          </AttachmentPrimitive.Root>
        )}
      </MessagePrimitive.Attachments>
      <div
        className={cn(
          field,
          "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
        )}
      >
        <MessagePrimitive.Parts components={{ Text }} />
      </div>
      <Meta label="You" />
    </MessagePrimitive.Root>
  );
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="flex flex-col items-start gap-1.5 text-sm leading-relaxed">
      <AuiIf
        condition={(s) =>
          s.message.status?.type === "running" && s.message.parts.length === 0
        }
      >
        <ShimmerLabel className="text-muted-foreground">Thinking</ShimmerLabel>
      </AuiIf>
      <MessagePrimitive.Parts components={{ Text }} />
      <Meta label="Assistant" />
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
        placeholder="Ask a follow-up"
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

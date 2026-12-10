"use client";

import {
  AttachmentPrimitive,
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  type CreateAttachment,
} from "@assistant-ui/react";
import { ArrowUpIcon, PaperclipIcon, SquareIcon, XIcon } from "lucide-react";
import {
  field,
  ghostButton,
  inkButton,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { DemoRuntimeProvider } from "./demo-runtime";

const initialAttachments: readonly CreateAttachment[] = [
  {
    id: "draft-store",
    type: "document",
    name: "draft-store.ts",
    contentType: "text/plain",
    content: [
      {
        type: "text",
        text: "export const drafts = new Map<string, string>();",
      },
    ],
  },
  {
    id: "switch-log",
    type: "document",
    name: "switch-log.txt",
    contentType: "text/plain",
    content: [{ type: "text", text: "thread switched, composer text: empty" }],
  },
];

const sendButton = cn(
  inkButton,
  "focus-visible:ring-foreground/20 focus-visible:ring-offset-background flex size-7 shrink-0 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-30",
);

export function PrimitiveAttachmentDemo() {
  return (
    <DemoRuntimeProvider
      messages={[]}
      attachments
      initialAttachments={initialAttachments}
    >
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
            "focus-within:border-foreground/20 flex flex-col gap-2 rounded-2xl p-2",
          )}
        >
          <AuiIf condition={(s) => s.composer.attachments.length > 0}>
            <div className="flex flex-wrap gap-1.5">
              <ComposerPrimitive.Attachments>
                {() => <ComposerAttachment />}
              </ComposerPrimitive.Attachments>
            </div>
          </AuiIf>
          <div className="flex items-end gap-1">
            <ComposerPrimitive.AddAttachment
              aria-label="Add files"
              className={cn(ghostButton, "size-7 shrink-0")}
            >
              <PaperclipIcon className="size-4" />
            </ComposerPrimitive.AddAttachment>
            <ComposerPrimitive.Input
              placeholder="Ask about these files"
              aria-label="Message"
              className="placeholder:text-muted-foreground max-h-32 min-h-7 flex-1 resize-none bg-transparent px-1 py-1 text-sm leading-relaxed outline-none"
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

function Thumb() {
  return (
    <AttachmentPrimitive.unstable_Thumb
      className={cn(
        paper,
        mono,
        "text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-lg",
      )}
    />
  );
}

function ComposerAttachment() {
  return (
    <AttachmentPrimitive.Root
      className={cn(
        field,
        "flex items-center gap-2 rounded-xl py-1 ps-1 pe-1 text-[13px]",
      )}
    >
      <Thumb />
      <span className="max-w-40 truncate">
        <AttachmentPrimitive.Name />
      </span>
      <AttachmentPrimitive.Remove
        aria-label="Remove file"
        className={cn(ghostButton, "size-5")}
      >
        <XIcon className="size-3" />
      </AttachmentPrimitive.Remove>
    </AttachmentPrimitive.Root>
  );
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap justify-end gap-1.5">
        <MessagePrimitive.Attachments>
          {() => (
            <AttachmentPrimitive.Root
              className={cn(
                field,
                "flex items-center gap-2 rounded-xl py-1 ps-1 pe-3 text-[13px]",
              )}
            >
              <Thumb />
              <span className="max-w-40 truncate">
                <AttachmentPrimitive.Name />
              </span>
            </AttachmentPrimitive.Root>
          )}
        </MessagePrimitive.Attachments>
      </div>
      <AuiIf condition={(s) => s.message.parts.length > 0}>
        <div
          className={cn(
            field,
            "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
          )}
        >
          <MessagePrimitive.Parts />
        </div>
      </AuiIf>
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

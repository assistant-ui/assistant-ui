"use client";

import { useState, type ComponentProps } from "react";
import {
  AssistantModalPrimitive,
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
} from "@assistant-ui/react";
import {
  ArrowUpIcon,
  ChevronDownIcon,
  MessageCircleIcon,
  SquareIcon,
} from "lucide-react";
import {
  field,
  floating,
  iconSwap,
  iconSwapIn,
  iconSwapOut,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { DemoRuntimeProvider } from "./demo-runtime";

const sendButton = cn(
  inkButton,
  "focus-visible:ring-foreground/20 focus-visible:ring-offset-background flex size-7 shrink-0 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-30",
);

export function PrimitiveAssistantModalDemo() {
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);

  return (
    <DemoRuntimeProvider>
      <div
        ref={setFrame}
        className="[container-type:size] flex h-[30rem] max-h-full w-full max-w-lg items-end justify-end"
      >
        <AssistantModalPrimitive.Root defaultOpen>
          <AssistantModalPrimitive.Anchor className="size-11">
            <AssistantModalPrimitive.Trigger asChild>
              <ModalButton />
            </AssistantModalPrimitive.Trigger>
          </AssistantModalPrimitive.Anchor>
          <AssistantModalPrimitive.Content
            side="top"
            align="end"
            sideOffset={12}
            portalProps={{ container: frame }}
            className={cn(
              floating,
              "z-50 flex h-[min(24rem,calc(100cqh-3.5rem))] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl shadow-lg outline-hidden",
              "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-bottom-2 motion-reduce:animate-none",
            )}
          >
            <ModalThread />
          </AssistantModalPrimitive.Content>
        </AssistantModalPrimitive.Root>
      </div>
    </DemoRuntimeProvider>
  );
}

function ModalButton({
  "data-state": state,
  className,
  ...props
}: ComponentProps<"button"> & { "data-state"?: string }) {
  const open = state === "open";
  return (
    <button
      type="button"
      aria-label={open ? "Close assistant" : "Open assistant"}
      {...props}
      className={cn(
        inkButton,
        "focus-visible:ring-foreground/20 focus-visible:ring-offset-background grid size-11 place-items-center rounded-full shadow-md outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2",
        className,
      )}
    >
      <MessageCircleIcon
        className={cn(iconSwap, "size-5", open ? iconSwapOut : iconSwapIn)}
      />
      <ChevronDownIcon
        className={cn(iconSwap, "size-5", open ? iconSwapIn : iconSwapOut)}
      />
    </button>
  );
}

function ModalThread() {
  return (
    <ThreadPrimitive.Root className="flex min-h-0 flex-1 flex-col">
      <div className="border-border/60 border-b px-4 py-3">
        <p className="text-sm font-medium">Assistant</p>
        <p className="text-muted-foreground text-xs">
          Help with composer drafts
        </p>
      </div>
      <ThreadPrimitive.Viewport className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-3">
        <ThreadPrimitive.Messages>
          {({ message }) =>
            message.role === "user" ? <UserMessage /> : <AssistantMessage />
          }
        </ThreadPrimitive.Messages>
      </ThreadPrimitive.Viewport>
      <div className="p-2">
        <ComposerPrimitive.Root
          className={cn(
            paper,
            "focus-within:border-foreground/20 flex items-end gap-2 rounded-xl p-1.5 ps-3",
          )}
        >
          <ComposerPrimitive.Input
            placeholder="Ask about the draft"
            aria-label="Message"
            className="placeholder:text-muted-foreground max-h-24 min-h-7 flex-1 resize-none bg-transparent py-1 text-sm leading-relaxed outline-none"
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
      </div>
    </ThreadPrimitive.Root>
  );
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-end">
      <div
        className={cn(
          field,
          "max-w-[85%] rounded-2xl px-3 py-1.5 text-sm leading-relaxed",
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

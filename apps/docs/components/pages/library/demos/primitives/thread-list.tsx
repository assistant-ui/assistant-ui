"use client";

import {
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadListItemMorePrimitive,
  ThreadListItemPrimitive,
  ThreadListPrimitive,
  ThreadPrimitive,
} from "@assistant-ui/react";
import {
  ArchiveIcon,
  ArrowUpIcon,
  MoreHorizontalIcon,
  PlusIcon,
  SquareIcon,
  Trash2Icon,
} from "lucide-react";
import {
  field,
  floating,
  ghostButton,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import {
  DEMO_MESSAGES,
  DemoThreadListRuntimeProvider,
  type DemoThread,
} from "./demo-runtime";

const threads: readonly DemoThread[] = [
  {
    id: "draft",
    title: "Composer draft lost on switch",
    messages: DEMO_MESSAGES,
  },
  {
    id: "streaming",
    title: "Reply stops after 30 seconds",
    messages: [
      { role: "user", content: "Long replies stop after about 30 seconds." },
      {
        role: "assistant",
        content:
          "That matches the default function timeout on most hosts. Raise the route's max duration, or stream through an edge function.",
      },
    ],
  },
  {
    id: "copy",
    title: "Copy button shows no check",
    messages: [
      { role: "user", content: "The copy button never shows its check mark." },
      {
        role: "assistant",
        content:
          "Copy sets data-copied for a few seconds. Style the check icon from that attribute and it will appear after each copy.",
      },
    ],
  },
  {
    id: "scroll",
    title: "Thread jumps while streaming",
    messages: [
      { role: "user", content: "The thread jumps when I scroll up mid-reply." },
      {
        role: "assistant",
        content:
          "The viewport follows new text only while you are at the bottom. Check that nothing else scrolls the container on each update.",
      },
    ],
  },
];

const row =
  "group relative flex h-8 items-center rounded-lg text-[13px] text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground data-active:bg-foreground/[0.06] data-active:text-foreground has-data-[state=open]:bg-foreground/[0.04] motion-reduce:transition-none";

const menuItem =
  "flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-[13px] outline-hidden select-none data-highlighted:bg-foreground/[0.06]";

const sendButton = cn(
  inkButton,
  "focus-visible:ring-foreground/20 focus-visible:ring-offset-background flex size-7 shrink-0 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-30",
);

export function PrimitiveThreadListDemo() {
  return (
    <DemoThreadListRuntimeProvider threads={threads}>
      <div className="@container h-[28rem] max-h-full w-full max-w-3xl">
        <div className="flex h-full flex-col gap-4 @xs:flex-row @xl:gap-6">
          <ThreadListPrimitive.Root className="flex max-h-44 shrink-0 flex-col gap-1 @xs:max-h-none @xs:w-36 @xl:w-56">
            <ThreadListPrimitive.New
              className={cn(
                row,
                "text-foreground focus-visible:ring-foreground/20 gap-2 px-2.5 outline-hidden focus-visible:ring-1",
              )}
            >
              <PlusIcon className="size-3.5" />
              New chat
            </ThreadListPrimitive.New>
            <p className="text-muted-foreground px-2.5 pt-3 pb-1 text-xs">
              Recent
            </p>
            <div className="flex min-h-0 flex-col gap-0.5 overflow-y-auto">
              <ThreadListPrimitive.Items>
                {() => <ThreadListItem />}
              </ThreadListPrimitive.Items>
            </div>
          </ThreadListPrimitive.Root>
          <div className="bg-border/60 hidden w-px shrink-0 @xs:block" />
          <Thread />
        </div>
      </div>
    </DemoThreadListRuntimeProvider>
  );
}

function ThreadListItem() {
  return (
    <ThreadListItemPrimitive.Root className={row}>
      <ThreadListItemPrimitive.Trigger className="focus-visible:ring-foreground/20 flex h-full min-w-0 flex-1 items-center rounded-lg ps-2.5 pe-8 text-start outline-hidden focus-visible:ring-1">
        <span className="truncate">
          <ThreadListItemPrimitive.Title fallback="New chat" />
        </span>
      </ThreadListItemPrimitive.Trigger>
      <ThreadListItemMorePrimitive.Root sharedFocusGroup>
        <ThreadListItemMorePrimitive.Trigger
          aria-label="Thread options"
          className={cn(
            ghostButton,
            "absolute end-1 top-1/2 size-6 -translate-y-1/2 opacity-0 group-hover:opacity-100 group-data-active:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100",
          )}
        >
          <MoreHorizontalIcon className="size-3.5" />
        </ThreadListItemMorePrimitive.Trigger>
        <ThreadListItemMorePrimitive.Content
          side="bottom"
          align="end"
          className={cn(floating, "z-50 min-w-36 rounded-xl p-1 shadow-md")}
        >
          <ThreadListItemPrimitive.Archive asChild>
            <ThreadListItemMorePrimitive.Item className={menuItem}>
              <ArchiveIcon className="size-3.5" />
              Archive
            </ThreadListItemMorePrimitive.Item>
          </ThreadListItemPrimitive.Archive>
          <ThreadListItemPrimitive.Delete asChild>
            <ThreadListItemMorePrimitive.Item
              className={cn(menuItem, "text-destructive")}
            >
              <Trash2Icon className="size-3.5" />
              Delete
            </ThreadListItemMorePrimitive.Item>
          </ThreadListItemPrimitive.Delete>
        </ThreadListItemMorePrimitive.Content>
      </ThreadListItemMorePrimitive.Root>
    </ThreadListItemPrimitive.Root>
  );
}

function Thread() {
  return (
    <ThreadPrimitive.Root className="flex min-w-0 flex-1 flex-col">
      <ThreadPrimitive.Viewport className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pt-1">
        <AuiIf condition={(s) => s.thread.isEmpty}>
          <p className="text-muted-foreground m-auto text-sm">
            A new chat. Ask anything.
          </p>
        </AuiIf>
        <ThreadPrimitive.Messages>
          {({ message }) =>
            message.role === "user" ? <UserMessage /> : <AssistantMessage />
          }
        </ThreadPrimitive.Messages>
      </ThreadPrimitive.Viewport>
      <ComposerPrimitive.Root
        className={cn(
          paper,
          "focus-within:border-foreground/20 mt-3 flex items-end gap-2 rounded-2xl p-2 ps-3.5",
        )}
      >
        <ComposerPrimitive.Input
          placeholder="Message this thread"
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
    </ThreadPrimitive.Root>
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

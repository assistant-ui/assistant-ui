"use client";

import {
  ActionBarPrimitive,
  BranchPickerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
} from "@assistant-ui/react";
import { ChevronLeftIcon, ChevronRightIcon, RefreshCwIcon } from "lucide-react";
import {
  field,
  ghostButton,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import {
  DRAFT_ANSWER,
  DRAFT_QUESTION,
  DemoRuntimeProvider,
  type DemoBranch,
} from "./demo-runtime";

const branches: readonly DemoBranch[] = [
  {
    id: "question",
    parentId: null,
    message: { role: "user", content: DRAFT_QUESTION },
  },
  {
    id: "answer-1",
    parentId: "question",
    message: { role: "assistant", content: DRAFT_ANSWER },
  },
  {
    id: "answer-2",
    parentId: "question",
    message: {
      role: "assistant",
      content:
        "Each thread mounts its own composer. When you switch away, that composer and its text are thrown out, so the draft needs to live somewhere longer-lived.",
    },
  },
  {
    id: "answer-3",
    parentId: "question",
    message: {
      role: "assistant",
      content:
        "Switching threads resets the composer state. Keep the draft in session storage under the thread id and restore it on mount.",
    },
  },
];

const navButton = cn(
  ghostButton,
  "size-7 disabled:pointer-events-none disabled:opacity-30",
);

export function PrimitiveBranchPickerDemo() {
  return (
    <DemoRuntimeProvider branches={{ items: branches, headId: "answer-3" }}>
      <div className="flex w-full max-w-lg flex-col gap-5">
        <ThreadPrimitive.Messages>
          {({ message }) =>
            message.role === "user" ? <UserMessage /> : <AssistantMessage />
          }
        </ThreadPrimitive.Messages>
      </div>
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
    <MessagePrimitive.Root className="flex flex-col gap-1.5">
      <div className="text-sm leading-relaxed">
        <MessagePrimitive.Parts />
      </div>
      <div className="-ms-1.5 flex items-center gap-1">
        <BranchPickerPrimitive.Root
          hideWhenSingleBranch
          className="text-muted-foreground flex items-center"
        >
          <BranchPickerPrimitive.Previous
            aria-label="Previous answer"
            className={navButton}
          >
            <ChevronLeftIcon className="size-3.5 rtl:rotate-180" />
          </BranchPickerPrimitive.Previous>
          <span className={cn(mono, "min-w-8 text-center tabular-nums")}>
            <BranchPickerPrimitive.Number /> / <BranchPickerPrimitive.Count />
          </span>
          <BranchPickerPrimitive.Next
            aria-label="Next answer"
            className={navButton}
          >
            <ChevronRightIcon className="size-3.5 rtl:rotate-180" />
          </BranchPickerPrimitive.Next>
        </BranchPickerPrimitive.Root>
        <ActionBarPrimitive.Root hideWhenRunning className="flex">
          <ActionBarPrimitive.Reload
            className={cn(ghostButton, "h-7 gap-1.5 px-2.5 text-xs")}
          >
            <RefreshCwIcon className="size-3.5" />
            Another answer
          </ActionBarPrimitive.Reload>
        </ActionBarPrimitive.Root>
      </div>
    </MessagePrimitive.Root>
  );
}

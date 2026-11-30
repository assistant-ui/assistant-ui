"use client";

import {
  ActionBarPrimitive,
  AssistantRuntimeProvider,
  BranchPickerPrimitive,
  ExportedMessageRepository,
  MessagePrimitive,
  ThreadPrimitive,
  useAui,
  useAuiState,
  useLocalRuntime,
  type ChatModelAdapter,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import { ChevronLeftIcon, ChevronRightIcon, RefreshCwIcon } from "lucide-react";
import { useEffect, useState } from "react";
import {
  field,
  ghostButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const at = (second: number) =>
  new Date(`2026-03-02T09:00:${String(second).padStart(2, "0")}Z`);

const user = (id: string, text: string, second: number): ThreadMessageLike => ({
  id,
  role: "user",
  content: text,
  createdAt: at(second),
});

const reply = (
  id: string,
  text: string,
  second: number,
): ThreadMessageLike => ({
  id,
  role: "assistant",
  content: text,
  createdAt: at(second),
});

/** Two versions of the question; the second has three replies. */
const REPOSITORY = ExportedMessageRepository.fromBranchableArray(
  [
    { parentId: null, message: user("q1", "Name a hiking app.", 0) },
    { parentId: "q1", message: reply("q1-a", "Trailhead.", 2) },
    {
      parentId: null,
      message: user("q2", "Name a hiking app for groups.", 10),
    },
    { parentId: "q2", message: reply("q2-a", "Switchback Social.", 12) },
    { parentId: "q2", message: reply("q2-b", "Ridgeline Crew.", 14) },
    {
      parentId: "q2",
      message: reply(
        "q2-c",
        "Cairn, after the stacks hikers leave for each other.",
        16,
      ),
    },
  ],
  { headId: "q2-c" },
);

const MORE = ["Basecamp Together.", "Summit Circle.", "Waypoint Group."];

function createModel(): ChatModelAdapter {
  let runs = 0;
  return {
    async run() {
      const text = MORE[runs % MORE.length] ?? "";
      runs += 1;
      return { content: [{ type: "text", text }] };
    },
  };
}

function SeedBranches() {
  const aui = useAui();
  const loading = useAuiState((s) => s.thread.isLoading);
  useEffect(() => {
    if (loading) return;
    aui.thread().import(REPOSITORY);
  }, [aui, loading]);
  return null;
}

const stepButton = cn(
  ghostButton,
  "size-6 disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-3.5",
);

function Picker({ label }: { label: string }) {
  return (
    <BranchPickerPrimitive.Root
      hideWhenSingleBranch
      role="group"
      aria-label={label}
      className="text-muted-foreground inline-flex items-center gap-0.5 text-xs"
    >
      <BranchPickerPrimitive.Previous
        aria-label="Previous version"
        className={stepButton}
      >
        <ChevronLeftIcon aria-hidden />
      </BranchPickerPrimitive.Previous>
      <span className="min-w-8 text-center tabular-nums">
        <BranchPickerPrimitive.Number /> / <BranchPickerPrimitive.Count />
      </span>
      <BranchPickerPrimitive.Next
        aria-label="Next version"
        className={stepButton}
      >
        <ChevronRightIcon aria-hidden />
      </BranchPickerPrimitive.Next>
    </BranchPickerPrimitive.Root>
  );
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex flex-col items-end gap-1">
      <div
        className={cn(
          field,
          "max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed",
        )}
      >
        <MessagePrimitive.Parts />
      </div>
      <Picker label="Question versions" />
    </MessagePrimitive.Root>
  );
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="flex flex-col gap-1">
      <div className="text-[13.5px] leading-relaxed">
        <MessagePrimitive.Parts />
      </div>
      <div className="-ms-1 flex items-center gap-1">
        <Picker label="Reply versions" />
        <ActionBarPrimitive.Root hideWhenRunning>
          <ActionBarPrimitive.Reload
            aria-label="Add a version"
            className={cn(
              ghostButton,
              "size-6 disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-3.5",
            )}
          >
            <RefreshCwIcon aria-hidden />
          </ActionBarPrimitive.Reload>
        </ActionBarPrimitive.Root>
      </div>
    </MessagePrimitive.Root>
  );
}

export function BranchPickerPrimitiveDemo() {
  const [model] = useState(createModel);
  const runtime = useLocalRuntime(model);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <SeedBranches />
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[340px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <ThreadPrimitive.Messages>
            {({ message }) =>
              message.role === "user" ? <UserMessage /> : <AssistantMessage />
            }
          </ThreadPrimitive.Messages>
        </ThreadPrimitive.Viewport>
        <p className="text-muted-foreground px-4 pb-3.5 text-xs">
          Regenerate a reply to add another version.
        </p>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

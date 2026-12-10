"use client";

import {
  ActionBarPrimitive,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAuiState,
} from "@assistant-ui/react";
import {
  CheckIcon,
  CopyIcon,
  PencilIcon,
  RefreshCwIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from "lucide-react";
import {
  field,
  ghostButton,
  iconSwap,
  iconSwapIn,
  iconSwapOut,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { DemoRuntimeProvider } from "./demo-runtime";

const actionButton = cn(
  ghostButton,
  "data-submitted:text-foreground size-7 disabled:pointer-events-none disabled:opacity-40",
);

export function PrimitiveActionBarDemo() {
  return (
    <DemoRuntimeProvider>
      <div className="flex w-full max-w-lg flex-col gap-5">
        <ThreadPrimitive.Messages>
          {({ message }) => {
            if (message.composer.isEditing) return <EditComposer />;
            if (message.role === "user") return <UserMessage />;
            return <AssistantMessage />;
          }}
        </ThreadPrimitive.Messages>
      </div>
    </DemoRuntimeProvider>
  );
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex flex-col items-end gap-1">
      <div
        className={cn(
          field,
          "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
        )}
      >
        <MessagePrimitive.Parts />
      </div>
      <ActionBarPrimitive.Root hideWhenRunning className="flex">
        <ActionBarPrimitive.Edit
          aria-label="Edit message"
          className={actionButton}
        >
          <PencilIcon className="size-3.5" />
        </ActionBarPrimitive.Edit>
      </ActionBarPrimitive.Root>
    </MessagePrimitive.Root>
  );
}

function CopyGlyph() {
  const copied = useAuiState((s) => s.message.isCopied);
  return (
    <span className="grid">
      <CopyIcon
        className={cn(iconSwap, "size-3.5", copied ? iconSwapOut : iconSwapIn)}
      />
      <CheckIcon
        className={cn(iconSwap, "size-3.5", copied ? iconSwapIn : iconSwapOut)}
      />
    </span>
  );
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="flex flex-col gap-1.5">
      <div className="text-sm leading-relaxed">
        <MessagePrimitive.Parts />
      </div>
      <ActionBarPrimitive.Root
        hideWhenRunning
        className="-ms-1.5 flex items-center gap-0.5"
      >
        <ActionBarPrimitive.Copy aria-label="Copy" className={actionButton}>
          <CopyGlyph />
        </ActionBarPrimitive.Copy>
        <ActionBarPrimitive.Reload
          aria-label="Regenerate"
          className={actionButton}
        >
          <RefreshCwIcon className="size-3.5" />
        </ActionBarPrimitive.Reload>
        <ActionBarPrimitive.FeedbackPositive
          aria-label="Helpful"
          className={actionButton}
        >
          <ThumbsUpIcon className="size-3.5" />
        </ActionBarPrimitive.FeedbackPositive>
        <ActionBarPrimitive.FeedbackNegative
          aria-label="Not helpful"
          className={actionButton}
        >
          <ThumbsDownIcon className="size-3.5" />
        </ActionBarPrimitive.FeedbackNegative>
      </ActionBarPrimitive.Root>
    </MessagePrimitive.Root>
  );
}

function EditComposer() {
  return (
    <MessagePrimitive.Root className="flex justify-end">
      <ComposerPrimitive.Root
        className={cn(
          paper,
          "focus-within:border-foreground/20 flex w-full max-w-[85%] flex-col gap-2 rounded-2xl p-2",
        )}
      >
        <ComposerPrimitive.Input
          aria-label="Edit message"
          className="min-h-7 resize-none bg-transparent px-1.5 py-1 text-sm leading-relaxed outline-none"
        />
        <div className="flex justify-end gap-1.5">
          <ComposerPrimitive.Cancel
            className={cn(ghostButton, "h-7 px-3 text-xs")}
          >
            Cancel
          </ComposerPrimitive.Cancel>
          <ComposerPrimitive.Send
            className={cn(
              inkButton,
              "focus-visible:ring-foreground/20 focus-visible:ring-offset-background h-7 rounded-full px-3 text-xs outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-40",
            )}
          >
            Save
          </ComposerPrimitive.Send>
        </div>
      </ComposerPrimitive.Root>
    </MessagePrimitive.Root>
  );
}

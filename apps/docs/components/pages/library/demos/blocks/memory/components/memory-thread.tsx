"use client";

import {
  AuiIf,
  defaultDirectiveFormatter,
  ErrorPrimitive,
  MessagePrimitive,
  SuggestionPrimitive,
  ThreadPrimitive,
  useAui,
  useAuiState,
  type TextMessagePartComponent,
} from "@assistant-ui/react";
import { ArrowDownIcon, BrainIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { createDirectiveText } from "@/components/assistant-ui/elements/directive-text.aui";
import {
  MessageActions,
  type Reaction,
} from "@/components/assistant-ui/elements/message-actions";
import {
  StreamingText,
  type Segment,
} from "@/components/assistant-ui/elements/streaming-text";
import {
  ghostButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { forgetMemories, useMemories } from "../lib/memory-store";
import { MemoryComposer } from "./memory-composer";

export function MemoryThread() {
  return (
    <ThreadPrimitive.Root className="flex h-full flex-col">
      <ThreadPrimitive.Viewport className="flex flex-1 flex-col overflow-y-auto px-4">
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col pt-4">
          <AuiIf condition={(s) => s.thread.isEmpty}>
            <Welcome />
          </AuiIf>
          <div className="flex flex-col gap-5 pb-8 empty:hidden">
            <ThreadPrimitive.Messages>
              {() => <Message />}
            </ThreadPrimitive.Messages>
          </div>
          <ThreadPrimitive.ViewportFooter className="bg-background sticky bottom-0 mt-auto flex flex-col pb-4">
            <ThreadPrimitive.ScrollToBottom
              aria-label="Scroll to the newest message"
              className={cn(
                ghostButton,
                paper,
                "absolute -top-11 size-8 self-center disabled:invisible",
              )}
            >
              <ArrowDownIcon className="size-4" />
            </ThreadPrimitive.ScrollToBottom>
            <MemoryComposer />
          </ThreadPrimitive.ViewportFooter>
        </div>
      </ThreadPrimitive.Viewport>
    </ThreadPrimitive.Root>
  );
}

function Welcome() {
  return (
    <div className="my-auto flex flex-col gap-4 px-1 pb-6">
      <p className="text-2xl font-medium tracking-tight">
        What should I remember?
      </p>
      <div className="flex flex-col">
        <ThreadPrimitive.Suggestions>
          {() => (
            <SuggestionPrimitive.Trigger
              send
              className="hover:bg-foreground/[0.04] focus-visible:ring-foreground/20 -mx-2 flex items-baseline gap-2 truncate rounded-lg px-2 py-2 text-start text-sm outline-none focus-visible:ring-1"
            >
              <SuggestionPrimitive.Title />
              <SuggestionPrimitive.Description className="text-muted-foreground truncate" />
            </SuggestionPrimitive.Trigger>
          )}
        </ThreadPrimitive.Suggestions>
      </div>
    </div>
  );
}

function Message() {
  const role = useAuiState((s) => s.message.role);
  return role === "user" ? <UserMessage /> : <AssistantMessage />;
}

const MemoryDirectiveText = createDirectiveText(defaultDirectiveFormatter, {
  iconMap: { memory: BrainIcon },
});

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-end">
      <div
        className={cn(
          paper,
          "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm wrap-break-word whitespace-pre-wrap",
        )}
      >
        <MessagePrimitive.Parts components={{ Text: MemoryDirectiveText }} />
      </div>
    </MessagePrimitive.Root>
  );
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="group/message flex flex-col items-start">
      <div className="w-full text-sm leading-relaxed wrap-break-word">
        <MessagePrimitive.Parts components={{ Text: ReplyText }} />
        <MessagePrimitive.Error>
          <ErrorPrimitive.Root className="border-destructive/20 bg-destructive/5 text-destructive mt-2 rounded-lg border px-3 py-2">
            <ErrorPrimitive.Message />
          </ErrorPrimitive.Root>
        </MessagePrimitive.Error>
      </div>
      <AuiIf condition={(s) => !s.message.isLast || !s.thread.isRunning}>
        <ReplyActions />
      </AuiIf>
    </MessagePrimitive.Root>
  );
}

/** A line of the reply as Streaming text segments: list marks become bullets, `code` is mono, emphasis marks drop. */
function toSegments(line: string): Segment[] {
  const plain = line
    .replace(/^#+\s*/, "")
    .replace(/^[-*]\s+/, "• ")
    .replace(/\*\*|__/g, "");
  return plain
    .split("`")
    .map((text, index) => ({ text: text.trim(), mono: index % 2 === 1 }))
    .filter((segment) => segment.text);
}

const wordCount = (segments: readonly Segment[]) =>
  segments.reduce(
    (count, segment) => count + segment.text.split(" ").length,
    0,
  );

const ReplyText: TextMessagePartComponent = ({ text, status }) => {
  const streaming = status.type === "running";
  const blocks = text
    .split(/\n{2,}/)
    .map((block) =>
      block
        .split("\n")
        .map((line) => toSegments(line.trim()))
        .filter((segments) => segments.length > 0),
    )
    .filter((lines) => lines.length > 0);
  const last = blocks.length - 1;

  return (
    <div className="flex flex-col gap-3 py-1">
      {blocks.map((lines, blockIndex) => (
        <div key={blockIndex} className="flex flex-col gap-0.5">
          {lines.map((segments, lineIndex) => (
            <StreamingText
              key={lineIndex}
              segments={segments}
              count={wordCount(segments)}
              streaming={
                streaming &&
                blockIndex === last &&
                lineIndex === lines.length - 1
              }
              className="min-h-0 max-w-none"
            />
          ))}
        </div>
      ))}
    </div>
  );
};

function ReplyActions() {
  const aui = useAui();
  const [copied, setCopied] = useState(false);
  const submitted = useAuiState(
    (s) => s.message.metadata.submittedFeedback?.type,
  );
  const [reaction, setReaction] = useState<Reaction>(
    submitted === "positive" ? "up" : submitted === "negative" ? "down" : null,
  );

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const [moreOpen, setMoreOpen] = useState(false);
  const { memories } = useMemories();
  const parts = useAuiState((s) => s.message.parts);
  const stillSaved = parts
    .flatMap((part) =>
      part.type === "tool-call" && part.toolName === "save_memory"
        ? ((part.result as { saved?: { id: string }[] } | undefined)?.saved ??
          [])
        : [],
    )
    .filter((saved) => memories.some((memory) => memory.id === saved.id));

  return (
    <div
      className={cn(
        "relative pt-1 opacity-0 transition-opacity group-focus-within/message:opacity-100 group-hover/message:opacity-100 motion-reduce:transition-none pointer-coarse:opacity-100",
        moreOpen && "opacity-100",
      )}
    >
      <MessageActions
        copied={copied}
        reaction={reaction}
        regenerating={false}
        onCopy={() => {
          void navigator.clipboard.writeText(aui.message().getCopyText()).then(
            () => setCopied(true),
            () => {},
          );
        }}
        onReactionChange={(next) => {
          setReaction(next);
          if (next)
            aui.message().submitFeedback({
              type: next === "up" ? "positive" : "negative",
            });
        }}
        onRegenerate={() => aui.message().reload()}
        onMore={() => setMoreOpen(true)}
      />
      <DropdownMenu open={moreOpen} onOpenChange={setMoreOpen}>
        <DropdownMenuTrigger
          aria-hidden
          tabIndex={-1}
          className="pointer-events-none absolute end-0 bottom-0 size-7"
        />
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem
            disabled={stillSaved.length === 0}
            onClick={() => forgetMemories(stillSaved.map((saved) => saved.id))}
          >
            Forget what this reply saved
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => aui.threads().switchToNewThread()}>
            Start a new chat
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

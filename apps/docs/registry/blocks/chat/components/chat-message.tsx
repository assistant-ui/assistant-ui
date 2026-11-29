"use client";

import {
  MessagePrimitive,
  useAui,
  useAuiState,
  type TextMessagePartComponent,
} from "@assistant-ui/react";
import { useEffect, useState } from "react";
import {
  ComposerAttachmentChip,
  ComposerAttachments,
} from "@/components/assistant-ui/elements/composer";
import { EditMessage } from "@/components/assistant-ui/elements/edit-message";
import { ErrorState } from "@/components/assistant-ui/elements/error-state";
import {
  MessageActions,
  type Reaction,
} from "@/components/assistant-ui/elements/message-actions";
import { MessageBranches } from "@/components/assistant-ui/elements/message-branches";
import {
  ReasoningPanel,
  type ReasoningStep,
} from "@/components/assistant-ui/elements/reasoning-panel";
import { StoppedRun } from "@/components/assistant-ui/elements/stopped-run";
import {
  StreamingText,
  type Segment,
} from "@/components/assistant-ui/elements/streaming-text";
import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export function ChatMessage() {
  const role = useAuiState((s) => s.message.role);
  return role === "user" ? <UserMessage /> : <AssistantMessage />;
}

/* Your message -------------------------------------------------------- */

/** A text file's contents travel inside the message; the bubble shows only what was typed. */
const withoutFiles = (text: string) =>
  text.replace(/<attachment[\s\S]*?<\/attachment>/g, "").trim();

function UserMessage() {
  const aui = useAui();
  const text = useAuiState((s) =>
    withoutFiles(
      s.message.content
        .map((part) => (part.type === "text" ? part.text : ""))
        .join("\n"),
    ),
  );
  const later = useAuiState((s) => {
    const index = s.thread.messages.findIndex(
      (message) => message.id === s.message.id,
    );
    return index === -1 ? 0 : s.thread.messages.length - index - 1;
  });
  const running = useAuiState((s) => s.thread.isRunning);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  return (
    <MessagePrimitive.Root className="flex flex-col items-end gap-2">
      <SentFiles />
      {text && (
        <EditMessage
          className={editing ? "max-w-xl" : "max-w-none"}
          value={editing ? draft : text}
          discardedReplies={later}
          editing={editing}
          {...(running
            ? {}
            : {
                onStartEdit: () => {
                  setDraft(text);
                  setEditing(true);
                },
              })}
          onValueChange={setDraft}
          onCancel={() => setEditing(false)}
          onSave={() => {
            const composer = aui.message().composer();
            composer.beginEdit();
            composer.setText(draft);
            composer.send();
            setEditing(false);
          }}
        />
      )}
      <Branches />
    </MessagePrimitive.Root>
  );
}

/** The files sent with the message: pictures and files as their own parts, text files inside the text. */
function SentFiles() {
  const files = useAuiState((s) =>
    s.message.content
      .flatMap((part) => {
        if (part.type === "image")
          return [`image\t${part.filename ?? "Image"}`];
        if (part.type === "file") return [`file\t${part.filename ?? "File"}`];
        if (part.type === "text")
          return [...part.text.matchAll(/<attachment name=([^>]+)>/g)].map(
            ([, name]) => `text\t${name!.replace(/^"|"$/g, "")}`,
          );
        return [];
      })
      .join("\n"),
  );
  if (!files) return null;
  return (
    <ComposerAttachments className="justify-end">
      {files.split("\n").map((entry, index) => {
        const [kind = "file", name = ""] = entry.split("\t");
        return (
          <ComposerAttachmentChip
            key={`${name}-${index}`}
            attachment={{
              name,
              meta: kind === "image" ? "Picture" : "File",
              state: "done",
              kind: kind === "image" ? "image" : "text",
            }}
          />
        );
      })}
    </ComposerAttachments>
  );
}

/** Pages between the versions of a message made by regenerating or editing. */
function Branches() {
  const aui = useAui();
  const number = useAuiState((s) => s.message.branchNumber);
  const count = useAuiState((s) => s.message.branchCount);
  if (count < 2) return null;
  return (
    <MessageBranches
      className="[&>p]:hidden"
      variants={Array.from({ length: count }, (_, i) => `Version ${i + 1}`)}
      index={number - 1}
      onIndexChange={(index) =>
        aui.message().switchToBranch({
          position: index < number - 1 ? "previous" : "next",
        })
      }
    />
  );
}

/* The reply ----------------------------------------------------------- */

function AssistantMessage() {
  const running = useAuiState((s) => s.message.status?.type === "running");
  const waiting = useAuiState(
    (s) => s.message.status?.type === "running" && s.message.parts.length === 0,
  );
  const stopped = useAuiState(
    (s) =>
      s.message.status?.type === "incomplete" &&
      s.message.status.reason === "cancelled",
  );

  return (
    <MessagePrimitive.Root className="group/message flex flex-col items-start gap-1.5">
      {waiting && <ThinkingIndicator label="Thinking" />}
      <ReplyReasoning />
      {stopped ? (
        <StoppedReply />
      ) : (
        <div className="w-full text-sm leading-relaxed wrap-break-word">
          <MessagePrimitive.Parts
            components={{ Text: ReplyText, Reasoning: () => null }}
          />
        </div>
      )}
      <ReplyError />
      {!running && !stopped && (
        <div className="flex items-center gap-2">
          <Branches />
          <ReplyActions />
        </div>
      )}
    </MessagePrimitive.Root>
  );
}

/** The model's thinking as steps: OpenAI writes each summary under a **title**. */
function toSteps(text: string): ReasoningStep[] {
  const titled = [...text.matchAll(/\*\*(.+?)\*\*\s*([\s\S]*?)(?=\*\*|$)/g)];
  if (titled.length > 0)
    return titled.map(([, title, body]) => ({
      title: title!.trim(),
      body: body!.trim(),
    }));
  return text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => {
      const [first = "", ...rest] = paragraph.split(/(?<=[.!?])\s+/);
      return { title: first, body: rest.join(" ") };
    });
}

function ReplyReasoning() {
  const reasoning = useAuiState((s) =>
    s.message.parts
      .map((part) => (part.type === "reasoning" ? part.text : ""))
      .filter(Boolean)
      .join("\n\n"),
  );
  const thinking = useAuiState(
    (s) =>
      s.message.status?.type === "running" &&
      !s.message.parts.some((part) => part.type === "text"),
  );
  const [open, setOpen] = useState(false);
  if (!reasoning) return null;
  const steps = toSteps(reasoning);
  return (
    <ReasoningPanel
      className="max-w-none"
      steps={steps}
      visibleSteps={steps.length}
      streaming={thinking}
      open={open}
      onOpenChange={setOpen}
      restingLabel={`Thought through ${steps.length} ${steps.length === 1 ? "step" : "steps"}`}
    />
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

function StoppedReply() {
  const aui = useAui();
  const text = useAuiState((s) =>
    s.message.parts
      .map((part) => (part.type === "text" ? part.text : ""))
      .join("\n"),
  );
  const last = useAuiState((s) => s.message.isLast);
  const words = text
    .split("\n")
    .map((line) => line.trim().replace(/^[-*]\s+/, "• "))
    .join(" ")
    .split(/\s+/)
    .filter(Boolean);
  return (
    <StoppedRun
      className={cn("max-w-none", !last && "[&_button]:hidden")}
      words={words}
      reason="stopped"
      onContinue={() => aui.thread().append("Continue")}
      onDiscard={() => void aui.message().delete()}
    />
  );
}

function ReplyError() {
  const aui = useAui();
  const error = useAuiState((s) =>
    s.message.status?.type === "incomplete" &&
    s.message.status.reason === "error"
      ? String(s.message.status.error ?? "") || "Something went wrong."
      : "",
  );
  if (!error) return null;
  return (
    <ErrorState
      className="max-w-none"
      title="The reply failed"
      detail={error}
      retrying={false}
      onRetry={() => aui.message().reload()}
    />
  );
}

function ReplyActions() {
  const aui = useAui();
  const [copied, setCopied] = useState(false);
  const submitted = useAuiState(
    (s) => s.message.metadata.submittedFeedback?.type,
  );
  const [reaction, setReaction] = useState<Reaction>(
    submitted === "positive" ? "up" : submitted === "negative" ? "down" : null,
  );
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <div
      className={cn(
        "relative opacity-0 transition-opacity group-focus-within/message:opacity-100 group-hover/message:opacity-100 motion-reduce:transition-none pointer-coarse:opacity-100",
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
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={() => aui.message().speak()}>
            Read aloud
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void aui.message().delete()}>
            Delete reply
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

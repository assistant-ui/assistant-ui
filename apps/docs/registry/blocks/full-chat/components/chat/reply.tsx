"use client";

import {
  MessagePrimitive,
  useAui,
  useAuiState,
  type TextMessagePartComponent,
} from "@assistant-ui/react";
import {
  ActivityIcon,
  GaugeIcon,
  RefreshCwIcon,
  Trash2Icon,
  Volume2Icon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ErrorState } from "@/components/assistant-ui/elements/error-state";
import { FeedbackDialog } from "@/components/assistant-ui/elements/feedback-dialog";
import { GuardrailNotice } from "@/components/assistant-ui/elements/guardrail-notice";
import {
  MessageActions,
  type Reaction,
} from "@/components/assistant-ui/elements/message-actions";
import { MessageTiming } from "@/components/assistant-ui/elements/message-timing";
import { QuoteReply } from "@/components/assistant-ui/elements/quote-reply";
import {
  ReasoningPanel,
  type ReasoningStep,
} from "@/components/assistant-ui/elements/reasoning-panel";
import { RegenerateMenu } from "@/components/assistant-ui/elements/regenerate-menu";
import { StoppedRun } from "@/components/assistant-ui/elements/stopped-run";
import {
  StreamingText,
  type Segment,
} from "@/components/assistant-ui/elements/streaming-text";
import { Suggestions } from "@/components/assistant-ui/elements/suggestions";
import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import { TraceWaterfall } from "@/components/assistant-ui/elements/trace-waterfall";
import { TypingIndicator } from "@/components/assistant-ui/elements/typing-indicator";
import { TOOL_UIS } from "../tools";
import { ToolFallbackUI, ToolGroupUI } from "../tools/tool-use";
import { recordSpan, useTrace } from "../../lib/activity";
import { findModel, priceLabel } from "../../lib/models";
import { nextModel } from "../../lib/next-model";
import { useSettings } from "../../lib/settings";
import { recordUsage } from "@/registry/blocks/usage-page/lib/usage";
import { cn } from "@/lib/utils";
import { Menu } from "./menu";
import { Branches } from "./branches";
import { ReplyReadAloud } from "./read-aloud";

export function AssistantReply() {
  const running = useAuiState(
    (s) =>
      s.message.status?.type === "running" ||
      s.message.status?.type === "requires-action",
  );
  const waiting = useAuiState(
    (s) => s.message.status?.type === "running" && s.message.parts.length === 0,
  );
  const stopped = useAuiState(
    (s) =>
      s.message.status?.type === "incomplete" &&
      s.message.status.reason === "cancelled",
  );
  const { models } = useSettings();
  const thinks = useAuiState(
    (s) => findModel(modelOf(s.message.metadata), models).reasoning,
  );
  const id = useAuiState((s) => s.message.id);
  const [panel, setPanel] = useState<Panel | null>(null);
  const { timing } = useSettings();

  return (
    <MessagePrimitive.Root
      data-message-id={id}
      className="group/message flex scroll-mt-16 flex-col items-start gap-2"
    >
      <TraceRecorder />
      <UsageRecorder />
      {waiting && (thinks ? <Thinking /> : <TypingIndicator variant="bare" />)}
      <ReplyReasoning />
      {stopped ? (
        <StoppedReply />
      ) : (
        <div className="flex w-full flex-col gap-3 text-sm leading-relaxed wrap-break-word">
          <MessagePrimitive.Parts
            components={{
              Text: ReplyText,
              Reasoning: () => null,
              tools: { by_name: TOOL_UIS, Fallback: ToolFallbackUI },
              ToolGroup: ToolGroupUI,
            }}
          />
        </div>
      )}
      <ReplyError />
      {!running && !stopped && (
        <ReplyActions
          panel={panel}
          onPanel={(next) =>
            setPanel((current) => (current === next ? null : next))
          }
        />
      )}
      {panel === "feedback" && <ReplyFeedback onDone={() => setPanel(null)} />}
      {panel === "read" && <ReplyReadAloud onEnd={() => setPanel(null)} />}
      {(panel === "timing" || (timing && !running)) && <ReplyTiming />}
      {panel === "trace" && <ReplyTrace />}
      <FollowUps />
    </MessagePrimitive.Root>
  );
}

const modelOf = (metadata: { custom?: Record<string, unknown> } | undefined) =>
  typeof metadata?.custom?.["model"] === "string"
    ? (metadata.custom["model"] as string)
    : undefined;

/** Adds the reply's token use to this visit's total. */
function UsageRecorder() {
  const id = useAuiState((s) => s.message.id);
  const threadId = useAuiState((s) => s.threads.mainThreadId);
  const usage = useAuiState((s) => s.message.metadata.custom?.["usage"]) as
    | { inputTokens?: number; outputTokens?: number }
    | undefined;
  const model = useAuiState((s) => modelOf(s.message.metadata));
  const input = usage?.inputTokens ?? 0;
  const output = usage?.outputTokens ?? 0;
  const running = useAuiState((s) => s.message.status?.type === "running");
  const [live, setLive] = useState(running);
  if (running && !live) setLive(true);
  useEffect(() => {
    // A reply opened from a saved chat was paid for on an earlier visit.
    if (!live || !model || (input === 0 && output === 0)) return;
    recordUsage(id, {
      model,
      threadId,
      inputTokens: input,
      outputTokens: output,
    });
  }, [id, live, model, threadId, input, output]);
  return null;
}

/** Seconds since this reply started, for the thinking line. */
function Thinking() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <ThinkingIndicator
      label="Thinking"
      elapsed={seconds > 0 ? `${seconds}s` : ""}
    />
  );
}

/** Notes when each part of the reply starts and ends, for its trace. */
function TraceRecorder() {
  const id = useAuiState((s) => s.message.id);
  const live = useRef(false);
  const shape = useAuiState(
    (s) =>
      s.message.parts
        .map((part, index) => {
          if (
            part.type !== "tool-call" &&
            part.type !== "reasoning" &&
            part.type !== "text"
          )
            return "";
          const name =
            part.type === "tool-call"
              ? part.toolName
              : part.type === "reasoning"
                ? "thinking"
                : "writing";
          const done =
            part.type === "tool-call"
              ? part.result !== undefined
              : s.message.status?.type !== "running" ||
                index < s.message.parts.length - 1;
          return `${index}:${name}:${done ? 1 : 0}`;
        })
        .filter(Boolean)
        .join("|") + `#${s.message.status?.type ?? ""}`,
  );

  useEffect(() => {
    if (!shape) return;
    const [parts = "", status] = shape.split("#");
    if (status === "running") live.current = true;
    if (!live.current) return;
    const now = performance.now();
    recordSpan(id, { id: "reply", name: "reply", start: now });
    if (status !== "running")
      recordSpan(id, { id: "reply", name: "reply", start: now, end: now });
    for (const entry of parts.split("|").filter(Boolean)) {
      const [index, name = "", done] = entry.split(":");
      recordSpan(id, {
        id: `part-${index}`,
        name,
        start: now,
        ...(done === "1" ? { end: now } : {}),
      });
    }
  }, [id, shape]);
  return null;
}

/** The model's thinking as steps: each summary sits under a **title**. */
/** One step per title: the Reasoning panel keys its steps by title, and a reply that thinks again after a tool can repeat one. */
function uniqueSteps(steps: readonly ReasoningStep[]): ReasoningStep[] {
  const byTitle = new Map<string, ReasoningStep>();
  for (const step of steps) {
    const seen = byTitle.get(step.title);
    byTitle.set(
      step.title,
      seen
        ? {
            title: step.title,
            body: [seen.body, step.body].filter(Boolean).join("\n\n"),
          }
        : step,
    );
  }
  return [...byTitle.values()];
}

function toSteps(text: string): ReasoningStep[] {
  const titled = [...text.matchAll(/\*\*(.+?)\*\*\s*([\s\S]*?)(?=\*\*|$)/g)];
  if (titled.length > 0)
    return uniqueSteps(
      titled.map(([, title, body]) => ({
        title: title!.trim(),
        body: body!.trim(),
      })),
    );
  return uniqueSteps(
    text
      .split(/\n{2,}/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean)
      .map((paragraph) => {
        const [first = "", ...rest] = paragraph.split(/(?<=[.!?])\s+/);
        return { title: first, body: rest.join(" ") };
      }),
  );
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
      !s.message.parts.some(
        (part) => part.type === "text" || part.type === "tool-call",
      ),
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

/* Reply text -------------------------------------------------------- */

/** A line as Streaming text segments: list marks become bullets, `code` is mono, emphasis marks drop. */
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

const plainBlock = (lines: readonly Segment[][]) =>
  lines.map((segments) => segments.map((s) => s.text).join(" ")).join(" ");

const QUOTE_ACTIONS = [
  { key: "quote", label: "Quote", icon: "quote" },
  { key: "explain", label: "Explain", icon: "explain" },
  { key: "rewrite", label: "Rewrite", icon: "rewrite" },
] as const;

interface Picked {
  block: number;
  start: number;
  end: number;
}

const ReplyText: TextMessagePartComponent = ({ text, status }) => {
  const aui = useAui();
  const messageId = useAuiState((s) => s.message.id);
  const streaming = status.type === "running";
  const [picked, setPicked] = useState<Picked | null>(null);
  const root = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (!picked) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPicked(null);
    };
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setPicked(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [picked]);

  /** A selection inside one paragraph opens the quote toolbar on it. */
  const onSelect = () => {
    if (streaming) return;
    const selection = window.getSelection();
    const chosen = selection?.toString().trim();
    if (!selection || !chosen || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    const element =
      range.commonAncestorContainer instanceof Element
        ? range.commonAncestorContainer
        : range.commonAncestorContainer.parentElement;
    const holder = element?.closest<HTMLElement>("[data-block]");
    if (!holder) return;
    const index = Number(holder.dataset["block"]);
    const plain = plainBlock(blocks[index] ?? []);
    const start = plain.indexOf(chosen);
    if (start === -1) return;
    selection.removeAllRanges();
    setPicked({ block: index, start, end: start + chosen.length });
  };

  return (
    <div ref={root} className="flex flex-col gap-3 py-1" onMouseUp={onSelect}>
      {blocks.map((lines, blockIndex) => {
        if (picked?.block === blockIndex) {
          const plain = plainBlock(lines);
          const selected = plain.slice(picked.start, picked.end);
          return (
            <QuoteReply
              key={blockIndex}
              className="max-w-none"
              before={plain.slice(0, picked.start)}
              selection={selected}
              after={plain.slice(picked.end)}
              actions={QUOTE_ACTIONS}
              toolbarVisible
              onAction={(key) => {
                setPicked(null);
                if (key === "quote") {
                  aui.composer().setQuote({ text: selected, messageId });
                  document
                    .querySelector<HTMLElement>("[data-composer-input]")
                    ?.focus();
                } else if (key === "explain") {
                  aui.thread().append(`Explain this part: “${selected}”`);
                } else {
                  aui
                    .thread()
                    .append(`Rewrite this more simply: “${selected}”`);
                }
              }}
            />
          );
        }
        return (
          <div
            key={blockIndex}
            data-block={blockIndex}
            className="flex flex-col gap-0.5"
          >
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
        );
      })}
    </div>
  );
};

/* Stopped and failed ------------------------------------------------- */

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

const errorText = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "message" in error &&
  typeof error.message === "string"
    ? error.message
    : String(error ?? "");

function ReplyError() {
  const aui = useAui();
  const error = useAuiState((s) =>
    s.message.status?.type === "incomplete" &&
    s.message.status.reason === "error"
      ? errorText(s.message.status.error) || "Something went wrong."
      : "",
  );
  const [retrying, setRetrying] = useState(false);
  if (!error) return null;
  if (/content policy|safety system|flagged/i.test(error)) {
    return (
      <GuardrailNotice
        className="max-w-none"
        title="This reply was held back"
        explanation={error}
        policy="Usage policy"
        alternatives={["Ask it a different way", "Start a new chat"]}
        onPick={(choice) =>
          choice === "Start a new chat"
            ? aui.threads().switchToNewThread()
            : document
                .querySelector<HTMLElement>("[data-composer-input]")
                ?.focus()
        }
      />
    );
  }
  return (
    <ErrorState
      className="max-w-none"
      title="The reply failed"
      detail={error}
      retrying={retrying}
      onRetry={() => {
        setRetrying(true);
        aui.message().reload();
      }}
    />
  );
}

/* Actions ------------------------------------------------------------ */

type Panel = "feedback" | "read" | "timing" | "trace" | "regen";

function ReplyActions({
  panel,
  onPanel,
}: {
  panel: Panel | null;
  onPanel: (panel: Panel) => void;
}) {
  const aui = useAui();
  const { models } = useSettings();
  const [copied, setCopied] = useState(false);
  const submitted = useAuiState(
    (s) => s.message.metadata.submittedFeedback?.type,
  );
  const reaction: Reaction =
    submitted === "positive" ? "up" : submitted === "negative" ? "down" : null;
  const [moreOpen, setMoreOpen] = useState(false);
  const model = useAuiState((s) => modelOf(s.message.metadata));
  const traced = useTrace(useAuiState((s) => s.message.id)).length > 0;
  const timed = useAuiState((s) => s.message.metadata.timing !== undefined);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const items = [
    {
      label: "Regenerate with…",
      icon: <RefreshCwIcon />,
      onSelect: () => onPanel("regen"),
    },
    {
      label: panel === "read" ? "Stop reading" : "Read aloud",
      icon: <Volume2Icon />,
      onSelect: () => onPanel("read"),
    },
    ...(timed
      ? [
          {
            label: "Reply timing",
            icon: <GaugeIcon />,
            onSelect: () => onPanel("timing"),
          },
        ]
      : []),
    ...(traced
      ? [
          {
            label: "View trace",
            icon: <ActivityIcon />,
            onSelect: () => onPanel("trace"),
          },
        ]
      : []),
    {
      label: "Delete reply",
      icon: <Trash2Icon />,
      onSelect: () => void aui.message().delete(),
    },
  ];

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-1 opacity-0 transition-opacity group-last/message:opacity-100 group-focus-within/message:opacity-100 group-hover/message:opacity-100 motion-reduce:transition-none pointer-coarse:opacity-100",
        (moreOpen || panel) && "opacity-100",
      )}
    >
      <div className="flex items-center gap-1">
        <Branches />
        <Menu
          open={moreOpen}
          onOpenChange={setMoreOpen}
          items={items}
          label="More actions"
        >
          {() => (
            <MessageActions
              copied={copied}
              reaction={reaction}
              regenerating={false}
              onCopy={() => {
                void navigator.clipboard
                  .writeText(aui.message().getCopyText())
                  .then(
                    () => setCopied(true),
                    () => {},
                  );
              }}
              onReactionChange={(next) => {
                if (next === "down") onPanel("feedback");
                if (next)
                  aui.message().submitFeedback({
                    type: next === "up" ? "positive" : "negative",
                  });
              }}
              onRegenerate={() => aui.message().reload()}
              onMore={() => setMoreOpen((open) => !open)}
            />
          )}
        </Menu>
      </div>
      {panel === "regen" && (
        <RegenerateMenu
          className="max-w-xs"
          options={models.map((entry) => ({
            id: entry.id,
            label: entry.name,
            detail: priceLabel(entry),
          }))}
          open
          currentId={model ?? ""}
          onPick={(id) => {
            onPanel("regen");
            nextModel.set(id);
            aui.message().reload();
          }}
        />
      )}
    </div>
  );
}

const REASONS = [
  "Not accurate",
  "Didn't follow the request",
  "Too long",
  "Unsafe or harmful",
  "Something else",
];

function ReplyFeedback({ onDone }: { onDone: () => void }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(onDone, 2400);
    return () => clearTimeout(timer);
  }, [sent, onDone]);
  return (
    <FeedbackDialog
      className="max-w-md"
      reasons={REASONS}
      selected={selected}
      note={note}
      sent={sent}
      onToggleReason={(reason) =>
        setSelected((current) =>
          current.includes(reason)
            ? current.filter((entry) => entry !== reason)
            : [...current, reason],
        )
      }
      onNoteChange={setNote}
      onSubmit={() => setSent(true)}
    />
  );
}

function ReplyTiming() {
  const timing = useAuiState((s) => s.message.metadata.timing);
  const usage = useAuiState((s) => s.message.metadata.custom?.["usage"]) as
    | { outputTokens?: number }
    | undefined;
  if (!timing) return null;
  const seconds = (ms: number | undefined) =>
    ms === undefined
      ? "–"
      : ms < 1000
        ? `${Math.round(ms)}ms`
        : `${(ms / 1000).toFixed(1)}s`;
  const tokens = usage?.outputTokens ?? timing.tokenCount;
  return (
    <MessageTiming
      className="max-w-none"
      streaming={timing.totalStreamTime === undefined}
      stats={[
        {
          label: "First token",
          value: seconds(
            timing.firstTokenTime !== undefined
              ? timing.firstTokenTime - timing.streamStartTime
              : undefined,
          ),
        },
        { label: "Total", value: seconds(timing.totalStreamTime) },
        {
          label: "Speed",
          value:
            timing.tokensPerSecond !== undefined
              ? `${Math.round(timing.tokensPerSecond)} tok/s`
              : "–",
        },
        { label: "Tokens", value: tokens !== undefined ? String(tokens) : "–" },
      ]}
    />
  );
}

function ReplyTrace() {
  const id = useAuiState((s) => s.message.id);
  const spans = useTrace(id);
  const root = spans.find((span) => span.id === "reply");
  if (!root) return null;
  const end = Math.max(...spans.map((span) => span.end ?? span.start));
  const total = Math.max(1, end - root.start);
  const rows = spans.map((span) => ({
    id: span.id,
    name: span.id === "reply" ? "reply" : span.name.replaceAll("_", " "),
    depth: span.id === "reply" ? 0 : 1,
    startMs: Math.round(span.start - root.start),
    durationMs: Math.max(1, Math.round((span.end ?? end) - span.start)),
    status:
      span.end === undefined ? ("running" as const) : ("completed" as const),
  }));
  return (
    <TraceWaterfall
      className="max-w-none"
      spans={rows}
      totalMs={Math.round(total)}
      visibleCount={rows.length}
    />
  );
}

/** Next messages the reply suggests, under the newest reply only. */
function FollowUps() {
  const aui = useAui();
  const last = useAuiState((s) => s.message.isLast);
  const running = useAuiState((s) => s.thread.isRunning);
  const { followUps } = useSettings();
  const suggestions = useAuiState((s) => {
    const part = s.message.parts.find(
      (entry) => entry.type === "data" && entry.name === "followups",
    );
    return part?.type === "data" ? part.data : undefined;
  }) as readonly string[] | undefined;
  if (!last || running || !followUps || !suggestions?.length) return null;
  return (
    <Suggestions
      className="mt-1 max-w-none justify-start"
      suggestions={suggestions}
      selectedSuggestion={null}
      cycle={0}
      onSuggestion={(text) => aui.thread().append(text)}
    />
  );
}

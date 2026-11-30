"use client";

import {
  AssistantRuntimeProvider,
  AuiIf,
  ComposerPrimitive,
  groupPartByType,
  MessagePartPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useLocalRuntime,
  type ChatModelAdapter,
  type ChatModelRunResult,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import {
  ArrowUpIcon,
  ChevronRightIcon,
  FileTextIcon,
  LinkIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  field,
  inkButton,
  mono,
  paper,
  ShimmerLabel,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });

async function* streamWords(
  text: string,
  signal: AbortSignal,
  before: ChatModelRunResult["content"] = [],
): AsyncGenerator<ChatModelRunResult> {
  let out = "";
  for (const word of text.split(/(?<= )/)) {
    await wait(40, signal);
    if (signal.aborted) return;
    out += word;
    yield { content: [...(before ?? []), { type: "text", text: out }] };
  }
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-end">
      <div
        className={cn(
          field,
          "max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed",
        )}
      >
        <MessagePrimitive.PartByIndex index={0} components={{ Text }} />
      </div>
    </MessagePrimitive.Root>
  );
}

function Composer({ placeholder }: { placeholder: string }) {
  return (
    <ThreadPrimitive.ViewportFooter className="bg-background dark:bg-popover sticky bottom-0 mt-auto pt-2 pb-4">
      <ComposerPrimitive.Root
        className={cn(field, "flex items-end gap-1.5 rounded-2xl p-1.5")}
      >
        <ComposerPrimitive.Input
          rows={1}
          aria-label="Message"
          placeholder={placeholder}
          className="placeholder:text-muted-foreground max-h-20 min-h-8 flex-1 resize-none bg-transparent px-2 py-1.5 text-[13.5px] outline-none"
        />
        <ComposerPrimitive.Send
          aria-label="Send"
          className={cn(
            inkButton,
            "flex size-8 shrink-0 items-center justify-center rounded-full disabled:opacity-30",
          )}
        >
          <ArrowUpIcon aria-hidden className="size-4" />
        </ComposerPrimitive.Send>
      </ComposerPrimitive.Root>
    </ThreadPrimitive.ViewportFooter>
  );
}

function Text() {
  return (
    <p className="text-[13.5px] leading-relaxed whitespace-pre-line">
      <MessagePartPrimitive.Text />
      <MessagePartPrimitive.InProgress>
        <span
          aria-hidden
          className="bg-foreground/60 ms-0.5 inline-block h-3.5 w-1.5 animate-pulse align-[-2px] motion-reduce:animate-none"
        />
      </MessagePartPrimitive.InProgress>
    </p>
  );
}

/* Parts: one renderer per part type */

const SWATCH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="90" viewBox="0 0 240 90"><rect width="80" height="90" fill="#2f4858"/><rect x="80" width="80" height="90" fill="#86bbd8"/><rect x="160" width="80" height="90" fill="#f6ae2d"/></svg>`;
const SWATCH = `data:image/svg+xml;base64,${btoa(SWATCH_SVG)}`;
const PALETTE = { name: "Harbor", colors: ["#2f4858", "#86bbd8", "#f6ae2d"] };

const PARTS_INITIAL: ThreadMessageLike[] = [
  {
    id: "u1",
    role: "user",
    content: "Pick a palette for the harbor festival poster.",
    createdAt: new Date("2026-03-02T09:00:00Z"),
  },
  {
    id: "a1",
    role: "assistant",
    createdAt: new Date("2026-03-02T09:00:05Z"),
    content: [
      {
        type: "text",
        text: "Deep slate for type, a sea blue for the field, and a warm gold for the date.",
      },
      { type: "image", image: SWATCH, filename: "harbor-palette.svg" },
      {
        type: "tool-call",
        toolCallId: "contrast-1",
        toolName: "check_contrast",
        args: { foreground: "#2f4858", background: "#86bbd8" },
        argsText: '{"foreground":"#2f4858","background":"#86bbd8"}',
        result: { ratio: 4.9, passes: "AA" },
      },
      { type: "data", name: "palette", data: PALETTE },
      {
        type: "file",
        filename: "harbor.ase",
        mimeType: "application/octet-stream",
        data: "QVNFRgABAAA=",
      },
      {
        type: "source",
        sourceType: "url",
        id: "src-1",
        url: "https://www.w3.org/TR/WCAG22/#contrast-minimum",
        title: "WCAG 2.2: Contrast (minimum)",
      },
    ],
  },
];

const partsModel: ChatModelAdapter = {
  run: ({ abortSignal }) =>
    streamWords(
      "Swap the gold for a coral if the poster prints on cream stock; gold loses contrast on warm paper.",
      abortSignal,
    ),
};

function Caption({ children }: { children: ReactNode }) {
  return <span className={cn(mono, "text-muted-foreground")}>{children}</span>;
}

function AssistantParts() {
  return (
    <MessagePrimitive.Root className="flex flex-col gap-2.5">
      <MessagePrimitive.Parts>
        {({ part }) => {
          switch (part.type) {
            case "text":
              return <Text />;
            case "image":
              return (
                <figure className="flex flex-col gap-1">
                  <MessagePartPrimitive.Image
                    alt="Three colour swatches: slate, sea blue and gold"
                    className="h-16 w-full max-w-60 rounded-lg object-cover"
                  />
                  <Caption>{part.filename}</Caption>
                </figure>
              );
            case "tool-call":
              return (
                <div
                  className={cn(
                    field,
                    "flex flex-col gap-0.5 rounded-lg px-2.5 py-2",
                  )}
                >
                  <Caption>{part.toolName}</Caption>
                  <span className="text-[13px]">
                    {part.result === undefined
                      ? "Checking contrast"
                      : `Ratio ${String((part.result as { ratio: number }).ratio)}:1, passes ${String((part.result as { passes: string }).passes)}`}
                  </span>
                </div>
              );
            case "data": {
              const data = part.data as typeof PALETTE;
              return (
                <div className="flex items-center gap-2">
                  <span className="flex" aria-hidden>
                    {data.colors.map((color) => (
                      <span
                        key={color}
                        style={{ background: color }}
                        className="ring-background -ms-1 size-4 rounded-full ring-2 first:ms-0"
                      />
                    ))}
                  </span>
                  <span className="text-[13px]">{data.name} palette</span>
                  <Caption>data · {part.name}</Caption>
                </div>
              );
            }
            case "file":
              return (
                <div className="flex items-center gap-2 text-[13px]">
                  <FileTextIcon
                    aria-hidden
                    className="text-muted-foreground size-3.5"
                  />
                  {part.filename}
                  <Caption>{part.mimeType}</Caption>
                </div>
              );
            case "source":
              return part.sourceType === "url" ? (
                <a
                  href={part.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 self-start text-xs underline-offset-2 hover:underline"
                >
                  <LinkIcon aria-hidden className="size-3" />
                  {part.title ?? part.url}
                </a>
              ) : null;
            default:
              return null;
          }
        }}
      </MessagePrimitive.Parts>
      <AuiIf
        condition={(s) =>
          s.message.role === "assistant" &&
          s.message.status?.type === "complete"
        }
      >
        <span className="text-muted-foreground text-xs">
          Shown once the reply finishes
        </span>
      </AuiIf>
    </MessagePrimitive.Root>
  );
}

export function MessagePrimitiveDemo() {
  const runtime = useLocalRuntime(partsModel, {
    initialMessages: PARTS_INITIAL,
  });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[460px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-5 overflow-y-auto px-4 pt-4">
          <ThreadPrimitive.Messages>
            {({ message }) =>
              message.role === "user" ? <UserMessage /> : <AssistantParts />
            }
          </ThreadPrimitive.Messages>
          <Composer placeholder="Ask about printing" />
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

/* Grouped parts: reasoning and tool calls folded into one step list */

const STEPS_REASONING =
  "Two airports are close enough. I should compare drive times before picking one.";
const STEP_CALLS = [
  { id: "drive-1", args: { from: "Hotel Arts", to: "BCN" }, minutes: 25 },
  { id: "drive-2", args: { from: "Hotel Arts", to: "GRO" }, minutes: 80 },
];
const STEPS_ANSWER =
  "Fly from El Prat (BCN). It is a 25 minute drive, against 80 minutes to Girona.";

const toolPart = (call: (typeof STEP_CALLS)[number], done: boolean) => ({
  type: "tool-call" as const,
  toolCallId: call.id,
  toolName: "drive_time",
  args: call.args,
  argsText: JSON.stringify(call.args),
  ...(done ? { result: { minutes: call.minutes } } : {}),
});

const GROUPED_INITIAL: ThreadMessageLike[] = [
  {
    id: "u1",
    role: "user",
    content: "Which airport should I fly out of?",
    createdAt: new Date("2026-03-02T09:00:00Z"),
  },
  {
    id: "a1",
    role: "assistant",
    createdAt: new Date("2026-03-02T09:00:06Z"),
    content: [
      { type: "reasoning", text: STEPS_REASONING },
      ...STEP_CALLS.map((call) => toolPart(call, true)),
      { type: "text", text: STEPS_ANSWER },
    ],
  },
];

const groupedModel: ChatModelAdapter = {
  async *run({ abortSignal }) {
    const reasoning = { type: "reasoning" as const, text: STEPS_REASONING };
    yield { content: [reasoning] };
    const calls: ReturnType<typeof toolPart>[] = [];
    for (const call of STEP_CALLS) {
      await wait(500, abortSignal);
      if (abortSignal.aborted) return;
      calls.push(toolPart(call, false));
      yield { content: [reasoning, ...calls] };
      await wait(600, abortSignal);
      if (abortSignal.aborted) return;
      calls[calls.length - 1] = toolPart(call, true);
      yield { content: [reasoning, ...calls] };
    }
    yield* streamWords(STEPS_ANSWER, abortSignal, [reasoning, ...calls]);
  },
};

function StepsGroup({
  running,
  count,
  children,
}: {
  running: boolean;
  count: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="group text-muted-foreground hover:text-foreground focus-visible:ring-foreground/20 -ms-1 flex items-center gap-1 self-start rounded-md px-1 py-0.5 text-[13px] outline-none focus-visible:ring-1"
      >
        <ChevronRightIcon
          aria-hidden
          className="size-3.5 transition-transform duration-150 group-aria-expanded:rotate-90 motion-reduce:transition-none"
        />
        {running ? (
          <ShimmerLabel>Working</ShimmerLabel>
        ) : (
          <span>{count} steps</span>
        )}
      </button>
      {open && (
        <ol className="border-foreground/10 ms-1.5 flex flex-col gap-2 border-s ps-3.5">
          {children}
        </ol>
      )}
    </div>
  );
}

function AssistantGrouped() {
  return (
    <MessagePrimitive.Root className="flex flex-col gap-2.5">
      <MessagePrimitive.GroupedParts
        indicator="empty"
        groupBy={groupPartByType({
          reasoning: ["group-steps"],
          "tool-call": ["group-steps", "group-tools"],
        })}
      >
        {({ part, children }) => {
          switch (part.type) {
            case "group-steps":
              return (
                <StepsGroup
                  running={part.status.type === "running"}
                  count={part.indices.length}
                >
                  {children}
                </StepsGroup>
              );
            case "group-tools":
              return (
                <li
                  className={cn(
                    field,
                    "flex flex-col gap-1 rounded-lg px-2.5 py-2",
                  )}
                >
                  <Caption>drive_time × {part.indices.length}</Caption>
                  <ul className="flex flex-col gap-0.5">{children}</ul>
                </li>
              );
            case "reasoning":
              return (
                <li className="text-muted-foreground text-[13px] leading-relaxed">
                  {part.text}
                </li>
              );
            case "tool-call": {
              const args = part.args as { to: string };
              const result = part.result as { minutes: number } | undefined;
              return (
                <li className="flex justify-between gap-3 text-[13px]">
                  <span>To {args.to}</span>
                  {result ? (
                    <span className="text-muted-foreground tabular-nums">
                      {result.minutes} min
                    </span>
                  ) : (
                    <ShimmerLabel className="text-muted-foreground">
                      Checking
                    </ShimmerLabel>
                  )}
                </li>
              );
            }
            case "text":
              return <Text />;
            case "indicator":
              return (
                <ShimmerLabel className="text-muted-foreground text-[13px]">
                  Thinking
                </ShimmerLabel>
              );
            default:
              return null;
          }
        }}
      </MessagePrimitive.GroupedParts>
    </MessagePrimitive.Root>
  );
}

export function MessageGroupedPrimitiveDemo() {
  const runtime = useLocalRuntime(groupedModel, {
    initialMessages: GROUPED_INITIAL,
  });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[400px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-5 overflow-y-auto px-4 pt-4">
          <ThreadPrimitive.Messages>
            {({ message }) =>
              message.role === "user" ? <UserMessage /> : <AssistantGrouped />
            }
          </ThreadPrimitive.Messages>
          <Composer placeholder="Ask again to watch the steps run" />
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

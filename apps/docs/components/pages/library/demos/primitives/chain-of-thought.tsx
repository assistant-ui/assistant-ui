"use client";

import {
  AuiIf,
  ChainOfThoughtPrimitive,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAuiState,
  type ReasoningMessagePartComponent,
  type ThreadMessageLike,
  type ToolCallMessagePartComponent,
} from "@assistant-ui/react";
import {
  ArrowUpIcon,
  CheckIcon,
  ChevronRightIcon,
  LoaderIcon,
  SquareIcon,
} from "lucide-react";
import {
  ShimmerLabel,
  field,
  ghostButton,
  inkButton,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import {
  DRAFT_ANSWER,
  DRAFT_QUESTION,
  DemoRuntimeProvider,
  type DemoReply,
} from "./demo-runtime";

const messages: readonly ThreadMessageLike[] = [
  { role: "user", content: DRAFT_QUESTION },
  {
    role: "assistant",
    content: [
      {
        type: "reasoning",
        text: "The draft is lost on a thread switch, so it probably lives in component state that unmounts.",
      },
      {
        type: "tool-call",
        toolCallId: "search-1",
        toolName: "search_code",
        args: { query: "composer draft" },
        argsText: '{"query":"composer draft"}',
        result: "composer.tsx: useState for the draft text",
      },
      {
        type: "reasoning",
        text: "It is plain useState in the composer, so it resets on every mount.",
      },
      { type: "text", text: DRAFT_ANSWER },
    ],
  },
];

const reply: DemoReply = [
  {
    type: "reasoning",
    text: "They want the draft to survive a reload too, so memory alone is not enough.",
  },
  {
    type: "tool-call",
    toolName: "read_file",
    args: { path: "lib/draft-store.ts" },
    result: "drafts kept in a Map, cleared on reload",
  },
  {
    type: "reasoning",
    text: "Moving the Map into session storage keeps it for the tab.",
  },
  {
    type: "text",
    text: "Back the draft store with session storage instead of a Map. Drafts then survive a reload and clear when the tab closes.",
  },
];

const sendButton = cn(
  inkButton,
  "focus-visible:ring-foreground/20 focus-visible:ring-offset-background flex size-7 shrink-0 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-30",
);

export function PrimitiveChainOfThoughtDemo() {
  return (
    <DemoRuntimeProvider messages={messages} replies={[reply]}>
      <ThreadPrimitive.Root className="flex w-full max-w-lg flex-col gap-4">
        <ThreadPrimitive.Viewport className="flex max-h-96 flex-col gap-5 overflow-y-auto">
          <ThreadPrimitive.Messages>
            {({ message }) =>
              message.role === "user" ? <UserMessage /> : <AssistantMessage />
            }
          </ThreadPrimitive.Messages>
        </ThreadPrimitive.Viewport>
        <ComposerPrimitive.Root
          className={cn(
            paper,
            "focus-within:border-foreground/20 flex items-end gap-2 rounded-2xl p-2 ps-3.5",
          )}
        >
          <ComposerPrimitive.Input
            placeholder="Ask it to look again"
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
    </DemoRuntimeProvider>
  );
}

const Reasoning: ReasoningMessagePartComponent = ({ text }) => (
  <p className="text-muted-foreground text-[13px] leading-relaxed">{text}</p>
);

const ToolStep: ToolCallMessagePartComponent = ({
  toolName,
  argsText,
  result,
  status,
}) => {
  const running = status.type === "running";
  return (
    <div className="flex items-start gap-2 text-[13px]">
      {running ? (
        <LoaderIcon className="text-muted-foreground mt-0.5 size-3.5 shrink-0 animate-spin motion-reduce:animate-none" />
      ) : (
        <CheckIcon className="text-muted-foreground mt-0.5 size-3.5 shrink-0" />
      )}
      <div className="flex min-w-0 flex-col gap-0.5">
        <span>
          <span className="font-medium">{toolName}</span>{" "}
          <span className={cn(mono, "text-muted-foreground")}>{argsText}</span>
        </span>
        {typeof result === "string" && (
          <span className={cn(mono, "text-muted-foreground")}>{result}</span>
        )}
      </div>
    </div>
  );
};

function ChainOfThought() {
  const collapsed = useAuiState((s) => s.chainOfThought.collapsed);
  const thinking = useAuiState(
    (s) =>
      s.message.status?.type === "running" &&
      s.message.parts.at(-1)?.type !== "text",
  );
  return (
    <ChainOfThoughtPrimitive.Root className="mb-2">
      <ChainOfThoughtPrimitive.AccordionTrigger
        className={cn(ghostButton, "-ms-2 h-7 gap-1 px-2 text-xs")}
      >
        <ShimmerLabel active={thinking}>
          {thinking ? "Thinking" : "Thought for a few seconds"}
        </ShimmerLabel>
        <ChevronRightIcon
          className={cn(
            "size-3.5 transition-transform duration-150 motion-reduce:transition-none rtl:rotate-180",
            !collapsed && "rotate-90 rtl:rotate-90",
          )}
        />
      </ChainOfThoughtPrimitive.AccordionTrigger>
      <AuiIf condition={(s) => !s.chainOfThought.collapsed}>
        <div className="border-border mt-1.5 flex flex-col gap-2 border-s ps-3">
          <ChainOfThoughtPrimitive.Parts
            components={{ Reasoning, tools: { Fallback: ToolStep } }}
          />
        </div>
      </AuiIf>
    </ChainOfThoughtPrimitive.Root>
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
      <MessagePrimitive.Parts components={{ ChainOfThought }} />
    </MessagePrimitive.Root>
  );
}

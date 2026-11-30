"use client";

import {
  ActionBarPrimitive,
  AssistantRuntimeProvider,
  AuiIf,
  ChainOfThoughtPrimitive,
  MessagePartPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAuiState,
  useLocalRuntime,
  type ChatModelAdapter,
  type ChatModelRunResult,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import { ChevronRightIcon, RefreshCwIcon } from "lucide-react";
import {
  field,
  ghostButton,
  mono,
  paper,
  ShimmerLabel,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const REASONING =
  "The user wants the cheapest way to reach Lisbon on Friday. Train fares change by the hour, so I should look them up instead of guessing.";
const ARGS = { from: "Porto", to: "Lisbon", date: "Friday" };
const RESULT = {
  cheapest: "07:09 Intercidades",
  fare: "€24.90",
  duration: "3h 05m",
};
const ANSWER =
  "The 07:09 Intercidades is the cheapest at €24.90 and takes about three hours.";

const INITIAL: ThreadMessageLike[] = [
  {
    id: "u1",
    role: "user",
    content: "Cheapest train from Porto to Lisbon on Friday?",
    createdAt: new Date("2026-03-02T09:00:00Z"),
  },
  {
    id: "a1",
    role: "assistant",
    createdAt: new Date("2026-03-02T09:00:06Z"),
    content: [
      { type: "reasoning", text: REASONING },
      {
        type: "tool-call",
        toolCallId: "search-1",
        toolName: "search_trains",
        args: ARGS,
        argsText: JSON.stringify(ARGS),
        result: RESULT,
      },
      { type: "text", text: ANSWER },
    ],
  },
];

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

const model: ChatModelAdapter = {
  async *run({ abortSignal }) {
    let reasoning = "";
    for (const word of REASONING.split(/(?<= )/)) {
      await wait(35, abortSignal);
      if (abortSignal.aborted) return;
      reasoning += word;
      yield { content: [{ type: "reasoning", text: reasoning }] };
    }
    const call = {
      type: "tool-call" as const,
      toolCallId: "search-2",
      toolName: "search_trains",
      args: ARGS,
      argsText: JSON.stringify(ARGS),
    };
    yield { content: [{ type: "reasoning", text: reasoning }, call] };
    await wait(900, abortSignal);
    if (abortSignal.aborted) return;
    let text = "";
    for (const word of ANSWER.split(/(?<= )/)) {
      await wait(35, abortSignal);
      if (abortSignal.aborted) return;
      text += word;
      const result: ChatModelRunResult = {
        content: [
          { type: "reasoning", text: reasoning },
          { ...call, result: RESULT },
          { type: "text", text },
        ],
      };
      yield result;
    }
  },
};

function StepCount() {
  const steps = useAuiState((s) => s.chainOfThought.parts.length);
  return (
    <span className="text-muted-foreground">
      {steps === 1 ? "1 step" : `${steps} steps`}
    </span>
  );
}

function ChainOfThought() {
  return (
    <ChainOfThoughtPrimitive.Root className="flex flex-col gap-2">
      <ChainOfThoughtPrimitive.AccordionTrigger className="group hover:text-foreground text-muted-foreground focus-visible:ring-foreground/20 -ms-1 flex items-center gap-1 self-start rounded-md px-1 py-0.5 text-[13px] outline-none focus-visible:ring-1">
        <ChevronRightIcon
          aria-hidden
          className="size-3.5 transition-transform duration-150 group-aria-expanded:rotate-90 motion-reduce:transition-none"
        />
        <AuiIf condition={(s) => s.chainOfThought.status.type === "running"}>
          <ShimmerLabel>Thinking</ShimmerLabel>
        </AuiIf>
        <AuiIf condition={(s) => s.chainOfThought.status.type !== "running"}>
          <span className="text-foreground/80">Thought</span>
          <span aria-hidden>·</span>
          <StepCount />
        </AuiIf>
      </ChainOfThoughtPrimitive.AccordionTrigger>
      <AuiIf condition={(s) => !s.chainOfThought.collapsed}>
        <ol className="border-foreground/10 ms-1.5 flex flex-col gap-2.5 border-s ps-3.5">
          <ChainOfThoughtPrimitive.Parts>
            {({ part }) => {
              if (part.type === "reasoning") {
                return (
                  <li className="text-muted-foreground text-[13px] leading-relaxed">
                    {part.text}
                  </li>
                );
              }
              if (part.type === "tool-call") {
                const done = part.result !== undefined;
                return (
                  <li
                    className={cn(
                      field,
                      "flex flex-col gap-1 rounded-lg px-2.5 py-2",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2 text-xs">
                      <span className={mono}>{part.toolName}</span>
                      {done ? (
                        <span className="text-muted-foreground">Done</span>
                      ) : (
                        <ShimmerLabel className="text-muted-foreground">
                          Running
                        </ShimmerLabel>
                      )}
                    </span>
                    <span
                      className={cn(mono, "text-muted-foreground truncate")}
                    >
                      {part.argsText}
                    </span>
                  </li>
                );
              }
              return null;
            }}
          </ChainOfThoughtPrimitive.Parts>
        </ol>
      </AuiIf>
    </ChainOfThoughtPrimitive.Root>
  );
}

function Text() {
  return (
    <p className="text-[13.5px] leading-relaxed">
      <MessagePartPrimitive.Text />
    </p>
  );
}

export function ChainOfThoughtPrimitiveDemo() {
  const runtime = useLocalRuntime(model, { initialMessages: INITIAL });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[380px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <ThreadPrimitive.Messages>
            {({ message }) =>
              message.role === "user" ? (
                <MessagePrimitive.Root className="flex justify-end">
                  <div
                    className={cn(
                      field,
                      "max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed",
                    )}
                  >
                    <MessagePrimitive.Parts />
                  </div>
                </MessagePrimitive.Root>
              ) : (
                <MessagePrimitive.Root className="flex flex-col gap-2">
                  <MessagePrimitive.Parts
                    components={{ Text, ChainOfThought }}
                  />
                  <ActionBarPrimitive.Root hideWhenRunning className="-ms-1.5">
                    <ActionBarPrimitive.Reload
                      aria-label="Run again"
                      className={cn(
                        ghostButton,
                        "size-7 disabled:opacity-30 [&_svg]:size-3.5",
                      )}
                    >
                      <RefreshCwIcon aria-hidden />
                    </ActionBarPrimitive.Reload>
                  </ActionBarPrimitive.Root>
                </MessagePrimitive.Root>
              )
            }
          </ThreadPrimitive.Messages>
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

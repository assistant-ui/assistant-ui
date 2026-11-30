"use client";

import {
  ActionBarPrimitive,
  AssistantRuntimeProvider,
  ErrorPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useLocalRuntime,
  type ChatModelAdapter,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import { CircleAlertIcon, RefreshCwIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { field, paper } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const FAILURE = "The model provider returned 429: rate limit reached.";

const INITIAL: ThreadMessageLike[] = [
  {
    id: "u1",
    role: "user",
    content: "Summarize yesterday's incident report.",
    createdAt: new Date("2026-03-02T09:00:00Z"),
  },
  {
    id: "a1",
    role: "assistant",
    content: "The outage began at 14:02 when",
    status: { type: "incomplete", reason: "error", error: FAILURE },
    createdAt: new Date("2026-03-02T09:00:05Z"),
  },
];

const REPLY =
  "The outage began at 14:02 when a config push removed the database host. Rolling it back restored service at 14:31.";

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

function createModel(shouldFail: () => boolean): ChatModelAdapter {
  return {
    async *run({ abortSignal }) {
      const fail = shouldFail();
      const words = REPLY.split(/(?<= )/);
      const upTo = fail ? 6 : words.length;
      let text = "";
      for (const word of words.slice(0, upTo)) {
        await wait(40, abortSignal);
        if (abortSignal.aborted) return;
        text += word;
        yield { content: [{ type: "text", text }] };
      }
      if (fail) {
        yield {
          content: [{ type: "text", text }],
          status: { type: "incomplete", reason: "error", error: FAILURE },
        };
      }
    },
  };
}

export function ErrorPrimitiveDemo() {
  const [failNext, setFailNext] = useState(true);
  const failRef = useRef(failNext);
  useEffect(() => {
    failRef.current = failNext;
  }, [failNext]);
  const [model] = useState(() => createModel(() => failRef.current));
  const runtime = useLocalRuntime(model, { initialMessages: INITIAL });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[320px] w-full max-w-xl flex-col rounded-[20px]",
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
                  <div className="text-[13.5px] leading-relaxed">
                    <MessagePrimitive.Parts />
                  </div>
                  <MessagePrimitive.Error>
                    <ErrorPrimitive.Root className="flex items-start gap-2 rounded-xl bg-red-500/[0.06] px-3 py-2.5 text-[13px] text-red-700 dark:bg-red-500/10 dark:text-red-300">
                      <CircleAlertIcon
                        aria-hidden
                        className="mt-0.5 size-3.5 shrink-0"
                      />
                      <ErrorPrimitive.Message className="flex-1 leading-relaxed" />
                      <ActionBarPrimitive.Root>
                        <ActionBarPrimitive.Reload className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium hover:bg-red-500/10 disabled:opacity-40">
                          <RefreshCwIcon aria-hidden className="size-3" />
                          Retry
                        </ActionBarPrimitive.Reload>
                      </ActionBarPrimitive.Root>
                    </ErrorPrimitive.Root>
                  </MessagePrimitive.Error>
                </MessagePrimitive.Root>
              )
            }
          </ThreadPrimitive.Messages>
        </ThreadPrimitive.Viewport>
        <label className="flex cursor-pointer items-center gap-2 px-4 pb-3.5 text-xs">
          <input
            type="checkbox"
            checked={failNext}
            onChange={(event) => setFailNext(event.target.checked)}
            className="accent-foreground size-3.5"
          />
          Fail the next attempt
        </label>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

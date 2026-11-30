"use client";

import {
  AssistantRuntimeProvider,
  AuiConfig,
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  SuggestionPrimitive,
  Suggestions,
  ThreadPrimitive,
  useAui,
  useAuiState,
  useLocalRuntime,
  type ChatModelAdapter,
} from "@assistant-ui/react";
import { ArrowUpIcon, RotateCcwIcon } from "lucide-react";
import { useId, useState } from "react";
import {
  field,
  ghostButton,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const PROMPTS = [
  {
    title: "Plan a week of dinners",
    label: "for two, under 30 minutes",
    prompt: "Plan a week of dinners for two that each take under 30 minutes.",
  },
  {
    title: "Use up leftovers",
    label: "rice, spinach and feta",
    prompt: "What can I make with leftover rice, spinach and feta?",
  },
  {
    title: "Convert a recipe",
    label: "from cups to grams",
    prompt: "Convert 2 cups of flour and 1 cup of sugar to grams.",
  },
];

const ANSWERS: Record<string, string> = {
  [PROMPTS[0]?.prompt ?? ""]:
    "Monday: lemon pasta. Tuesday: chickpea curry. Wednesday: fried rice. Thursday: sheet-pan gnocchi. Friday: tacos.",
  [PROMPTS[1]?.prompt ?? ""]:
    "Spinach and feta fried rice: fry the rice hot, wilt the spinach, and crumble the feta over at the end.",
  [PROMPTS[2]?.prompt ?? ""]:
    "2 cups of flour is about 250 g, and 1 cup of sugar is about 200 g.",
};

const model: ChatModelAdapter = {
  async run({ messages }) {
    const asked =
      messages.at(-1)?.content.find((part) => part.type === "text")?.text ?? "";
    return {
      content: [
        {
          type: "text",
          text: ANSWERS[asked] ?? "Pick a suggestion to see it answered.",
        },
      ],
    };
  },
};

const config = AuiConfig({ suggestions: Suggestions(PROMPTS) });

function StartOver() {
  const aui = useAui();
  const running = useAuiState((s) => s.thread.isRunning);
  return (
    <button
      type="button"
      disabled={running}
      onClick={() => aui.thread().reset()}
      className={cn(
        ghostButton,
        "gap-1.5 self-center px-2.5 py-1 text-xs disabled:opacity-40 [&_svg]:size-3",
      )}
    >
      <RotateCcwIcon aria-hidden />
      Start over
    </button>
  );
}

export function SuggestionPrimitiveDemo() {
  const runtime = useLocalRuntime(model);
  const [send, setSend] = useState(true);
  const name = useId();

  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[420px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <fieldset className="flex items-center gap-2 px-4 pt-3.5">
          <legend className="sr-only">On click</legend>
          <span aria-hidden className="text-muted-foreground text-xs">
            On click
          </span>
          <div className={cn(field, "flex rounded-full p-0.5")}>
            {[
              { value: true, label: "Send" },
              { value: false, label: "Fill composer" },
            ].map((option) => (
              <label
                key={option.label}
                className="has-[:checked]:bg-background has-[:checked]:dark:bg-foreground/10 has-[:focus-visible]:ring-foreground/20 cursor-pointer rounded-full px-2.5 py-1 text-xs has-[:checked]:shadow-sm has-[:focus-visible]:ring-1"
              >
                <input
                  type="radio"
                  name={name}
                  checked={send === option.value}
                  onChange={() => setSend(option.value)}
                  className="sr-only"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
        <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4">
          <AuiIf condition={(s) => s.thread.isEmpty}>
            <div className="my-auto flex flex-col gap-1">
              <h3 className="px-2 pb-1 text-[15px] font-medium">
                What are we cooking?
              </h3>
              <ThreadPrimitive.Suggestions>
                {() => (
                  <SuggestionPrimitive.Trigger
                    send={send}
                    className="hover:bg-foreground/[0.04] focus-visible:ring-foreground/20 flex flex-col items-start rounded-xl px-2 py-2 text-start outline-none focus-visible:ring-1 disabled:opacity-40"
                  >
                    <SuggestionPrimitive.Title className="text-[13.5px]" />
                    <SuggestionPrimitive.Description className="text-muted-foreground text-xs" />
                  </SuggestionPrimitive.Trigger>
                )}
              </ThreadPrimitive.Suggestions>
            </div>
          </AuiIf>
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
                <MessagePrimitive.Root className="text-[13.5px] leading-relaxed">
                  <MessagePrimitive.Parts />
                </MessagePrimitive.Root>
              )
            }
          </ThreadPrimitive.Messages>
          <AuiIf condition={(s) => !s.thread.isEmpty}>
            <StartOver />
          </AuiIf>
          <ThreadPrimitive.ViewportFooter className="bg-background dark:bg-popover sticky bottom-0 mt-auto pt-2 pb-4">
            <ComposerPrimitive.Root
              className={cn(field, "flex items-end gap-1.5 rounded-2xl p-1.5")}
            >
              <ComposerPrimitive.Input
                rows={1}
                aria-label="Message"
                placeholder="Ask about a recipe"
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
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

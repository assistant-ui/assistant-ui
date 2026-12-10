"use client";

import {
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  SuggestionPrimitive,
  ThreadPrimitive,
  type SuggestionConfig,
} from "@assistant-ui/react";
import { ArrowUpIcon, SquareIcon } from "lucide-react";
import {
  field,
  fieldInteractive,
  inkButton,
  paper,
  pressable,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { DemoRuntimeProvider } from "./demo-runtime";

const suggestions: readonly SuggestionConfig[] = [
  {
    title: "Keep the draft",
    label: "when switching threads",
    prompt: "How do I keep a composer draft when switching threads?",
  },
  {
    title: "Clear it after sending",
    label: "so old text never returns",
    prompt: "When should I clear a saved draft?",
  },
  {
    title: "Save while typing",
    label: "without slowing input",
    prompt: "How often should I save the draft while someone types?",
  },
];

const reply = (question: string) => {
  if (question.includes("clear"))
    return "Clear it right after a send. Otherwise the last message comes back the next time the thread opens.";
  if (question.includes("often"))
    return "Debounce the save by a few hundred milliseconds. Typing stays smooth and the last keystrokes still land.";
  return "Key the saved draft by thread id, then read it back when the composer first renders. The text survives a switch and a reload.";
};

const sendButton = cn(
  inkButton,
  "focus-visible:ring-foreground/20 focus-visible:ring-offset-background flex size-7 shrink-0 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-30",
);

export function PrimitiveSuggestionDemo() {
  return (
    <DemoRuntimeProvider
      messages={[]}
      replies={reply}
      suggestions={suggestions}
    >
      <ThreadPrimitive.Root className="flex w-full max-w-lg flex-col gap-4">
        <AuiIf condition={(s) => s.thread.isEmpty}>
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground px-1 text-xs">
              Start with a question
            </p>
            <div className="flex flex-col gap-1.5">
              <ThreadPrimitive.Suggestions>
                {() => (
                  <SuggestionPrimitive.Trigger
                    send
                    className={cn(
                      fieldInteractive,
                      pressable,
                      "focus-visible:ring-foreground/20 flex flex-col items-start gap-0.5 rounded-xl px-3.5 py-2.5 text-start outline-hidden focus-visible:ring-1",
                    )}
                  >
                    <SuggestionPrimitive.Title className="text-sm font-medium" />
                    <SuggestionPrimitive.Description className="text-muted-foreground text-xs" />
                  </SuggestionPrimitive.Trigger>
                )}
              </ThreadPrimitive.Suggestions>
            </div>
          </div>
        </AuiIf>
        <AuiIf condition={(s) => !s.thread.isEmpty}>
          <ThreadPrimitive.Viewport className="flex max-h-72 flex-col gap-5 overflow-y-auto">
            <ThreadPrimitive.Messages>
              {({ message }) =>
                message.role === "user" ? <UserMessage /> : <AssistantMessage />
              }
            </ThreadPrimitive.Messages>
          </ThreadPrimitive.Viewport>
          <div className="flex flex-wrap gap-1.5">
            <ThreadPrimitive.Suggestions>
              {() => (
                <SuggestionPrimitive.Trigger
                  send
                  className={cn(
                    fieldInteractive,
                    pressable,
                    "focus-visible:ring-foreground/20 rounded-full px-3 py-1 text-xs outline-hidden focus-visible:ring-1 disabled:opacity-40",
                  )}
                >
                  <SuggestionPrimitive.Title />
                </SuggestionPrimitive.Trigger>
              )}
            </ThreadPrimitive.Suggestions>
          </div>
        </AuiIf>
        <ComposerPrimitive.Root
          className={cn(
            paper,
            "focus-within:border-foreground/20 flex items-end gap-2 rounded-2xl p-2 ps-3.5",
          )}
        >
          <ComposerPrimitive.Input
            placeholder="Or ask your own"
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
      <MessagePrimitive.Parts />
    </MessagePrimitive.Root>
  );
}

"use client";

import {
  AssistantRuntimeProvider,
  ComposerPrimitive,
  MessagePrimitive,
  SelectionToolbarPrimitive,
  ThreadPrimitive,
  useLocalRuntime,
  type ChatModelAdapter,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import {
  ArrowUpIcon,
  CheckIcon,
  CopyIcon,
  QuoteIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  field,
  floating,
  ghostButton,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const INITIAL: ThreadMessageLike[] = [
  {
    id: "u1",
    role: "user",
    content: "Why does my sourdough come out flat?",
    createdAt: new Date("2026-03-02T09:00:00Z"),
  },
  {
    id: "a1",
    role: "assistant",
    content:
      "Usually the starter is past its peak. Feed it, wait until it doubles, and mix the dough then. A flat loaf can also mean the dough was overproofed, so try a shorter bulk ferment at warm room temperature.",
    createdAt: new Date("2026-03-02T09:00:04Z"),
  },
];

const model: ChatModelAdapter = {
  async run({ messages }) {
    const quoted = messages.at(-1)?.metadata.custom["quote"];
    return {
      content: [
        {
          type: "text",
          text: quoted
            ? "Good catch. Two to three hours at about 26°C is a safe place to start."
            : "Select part of a reply to quote it in your question.",
        },
      ],
    };
  },
};

const toolbarButton =
  "flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[13px] outline-none transition-colors hover:bg-foreground/[0.06] focus-visible:ring-1 focus-visible:ring-foreground/20 motion-reduce:transition-none [&_svg]:size-3.5 [&_svg]:text-muted-foreground";

function CopySelection() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1400);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      className={toolbarButton}
      onClick={() => {
        const text = window.getSelection()?.toString() ?? "";
        navigator.clipboard
          .writeText(text)
          .then(() => setCopied(true))
          .catch(console.error);
      }}
    >
      {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export function SelectionToolbarPrimitiveDemo() {
  const runtime = useLocalRuntime(model, { initialMessages: INITIAL });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[420px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4">
          <p className="text-muted-foreground text-xs">
            Select words in the reply to quote or copy them.
          </p>
          <ThreadPrimitive.Messages>
            {({ message }) =>
              message.role === "user" ? (
                <MessagePrimitive.Root
                  data-aui-quote-selectable="false"
                  className="flex flex-col items-end gap-1"
                >
                  <MessagePrimitive.Quote>
                    {({ text }) => (
                      <p className="text-muted-foreground border-foreground/15 max-w-[85%] border-s-2 ps-2 text-xs leading-relaxed">
                        {text}
                      </p>
                    )}
                  </MessagePrimitive.Quote>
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
                <MessagePrimitive.Root className="text-[13.5px] leading-relaxed selection:bg-blue-500/20">
                  <MessagePrimitive.Parts />
                </MessagePrimitive.Root>
              )
            }
          </ThreadPrimitive.Messages>
          <ThreadPrimitive.ViewportFooter className="bg-background dark:bg-popover sticky bottom-0 mt-auto pt-2 pb-4">
            <ComposerPrimitive.Root
              className={cn(field, "flex flex-col gap-1.5 rounded-2xl p-1.5")}
            >
              <ComposerPrimitive.Quote className="bg-background dark:bg-foreground/[0.06] flex items-start gap-2 rounded-xl px-2.5 py-2">
                <QuoteIcon
                  aria-hidden
                  className="text-muted-foreground mt-0.5 size-3.5 shrink-0"
                />
                <ComposerPrimitive.QuoteText className="text-muted-foreground line-clamp-2 flex-1 text-xs leading-relaxed" />
                <ComposerPrimitive.QuoteDismiss
                  aria-label="Remove quote"
                  className={cn(ghostButton, "size-5 shrink-0 [&_svg]:size-3")}
                >
                  <XIcon aria-hidden />
                </ComposerPrimitive.QuoteDismiss>
              </ComposerPrimitive.Quote>
              <div className="flex items-end gap-1.5">
                <ComposerPrimitive.Input
                  rows={1}
                  aria-label="Message"
                  placeholder="Ask about the quote"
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
              </div>
            </ComposerPrimitive.Root>
          </ThreadPrimitive.ViewportFooter>
        </ThreadPrimitive.Viewport>
        <SelectionToolbarPrimitive.Root
          aria-label="Selection actions"
          className={cn(
            floating,
            "flex items-center gap-0.5 rounded-2xl p-1 shadow-lg",
          )}
        >
          <SelectionToolbarPrimitive.Quote className={toolbarButton}>
            <QuoteIcon aria-hidden />
            Quote
          </SelectionToolbarPrimitive.Quote>
          <CopySelection />
        </SelectionToolbarPrimitive.Root>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

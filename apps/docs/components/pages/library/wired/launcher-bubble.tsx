"use client";

import { useState } from "react";
import {
  ChatPanel,
  ChatPanelMessages,
  ChatPanelTyping,
  ChatPanelUserMessage,
} from "@/components/assistant-ui/elements/chat-panel";
import { LauncherBubble } from "@/components/assistant-ui/elements/launcher-bubble";
import { StreamingText } from "@/components/assistant-ui/elements/streaming-text";
import { useTicks, useWiredStatus } from "./wired-thread";

const TYPING_TICKS = 6;

/** A prompt the launcher offers, and the answer the chat it opens gives. */
type Question = { prompt: string; reply: string };

const QUESTIONS: readonly Question[] = [
  {
    prompt: "How do I add a thread list?",
    reply:
      "Wrap your app in a remote thread list runtime, then render ThreadList beside Thread. Threads save as you go.",
  },
  {
    prompt: "What changed in 0.14?",
    reply:
      "0.14 moved the runtime into @assistant-ui/core and dropped the legacy thread list. Run the codemod before upgrading.",
  },
  {
    prompt: "Show me an external store example",
    reply:
      "useExternalStoreRuntime takes your messages and an onNew callback. The with-external-store example wires it to Zustand.",
  },
];

const STATUS = {
  closed: [
    "Closed",
    "The bubble waits in the corner and counts unread messages.",
  ],
  open: [
    "Open",
    "The launcher greets the reader and offers questions to start with.",
  ],
  typing: [
    "Typing",
    "A question was picked, so the chat opened and is replying.",
  ],
  streaming: [
    "Streaming",
    "The reply streams into the chat the launcher opened.",
  ],
  done: ["Answered", "The reply finished. The bubble reopens the launcher."],
} as const;

/** Open the launcher, pick a question, and get the answer in the chat it opens. */
export function WiredLauncherBubble() {
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState<{ id: number; question: Question } | null>(
    null,
  );
  const ticks = useTicks(
    run !== null,
    100,
    run?.id,
    TYPING_TICKS + (run?.question.reply.split(" ").length ?? 0),
  );
  const words = run?.question.reply.split(" ").length ?? 0;
  const count = Math.max(0, Math.min(ticks - TYPING_TICKS, words));
  const phase = open
    ? "open"
    : !run
      ? "closed"
      : ticks < TYPING_TICKS
        ? "typing"
        : count < words
          ? "streaming"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <div className="flex h-full w-full flex-col items-end justify-end gap-3 p-2">
      {run && !open && (
        <ChatPanel className="max-w-[19rem]">
          <ChatPanelMessages>
            <ChatPanelUserMessage>{run.question.prompt}</ChatPanelUserMessage>
            {phase === "typing" && <ChatPanelTyping />}
            {count > 0 && (
              <StreamingText
                segments={[{ text: run.question.reply }]}
                count={count}
                streaming={count < words}
                className="text-foreground/70 min-h-0 max-w-[85%] self-start text-xs"
              />
            )}
          </ChatPanelMessages>
        </ChatPanel>
      )}
      <LauncherBubble
        open={open}
        unread={run ? 0 : 2}
        greeting="Need a hand with assistant-ui?"
        prompts={QUESTIONS.map((question) => question.prompt)}
        onToggle={() => setOpen((current) => !current)}
        onPick={(prompt) => {
          setOpen(false);
          setRun({
            id: (run?.id ?? 0) + 1,
            question: QUESTIONS.find(
              (question) => question.prompt === prompt,
            ) ?? {
              prompt,
              reply: "Here is a short answer.",
            },
          });
        }}
      />
    </div>
  );
}

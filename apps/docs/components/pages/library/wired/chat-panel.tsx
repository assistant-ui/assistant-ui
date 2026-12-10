"use client";

import { useState } from "react";
import {
  ChatPanel,
  ChatPanelAssistantMessage,
  ChatPanelComposer,
  ChatPanelMessages,
  ChatPanelTyping,
  ChatPanelUserMessage,
} from "@/components/assistant-ui/elements/chat-panel";
import { StreamingText } from "@/components/assistant-ui/elements/streaming-text";
import { Suggestions } from "@/components/assistant-ui/elements/suggestions";
import { starterRow, useTicks, useWiredStatus } from "./wired-thread";

const TYPING_TICKS = 6;

/** A question asked in the side panel, and the reply it streams back. */
type Question = { prompt: string; reply: string };

const QUESTIONS: readonly Question[] = [
  {
    prompt: "Why did my draft disappear?",
    reply:
      "Drafts were living in component state, so switching threads reset them. The runtime now keys every draft by thread id and restores it when you come back.",
  },
  {
    prompt: "How do I export this thread?",
    reply:
      "Open the thread menu and pick Export. You get a Markdown file with every message and tool call, named after the thread title.",
  },
  {
    prompt: "Can I change the model mid-thread?",
    reply:
      "Yes. The next message uses the new model and the earlier ones stay as they were. Context carries over up to the new model's limit.",
  },
];

const STATUS = {
  idle: ["Waiting", "The panel is open with nothing asked yet."],
  typing: [
    "Typing",
    "The dots hold the reply's place until the first word arrives.",
  ],
  streaming: ["Streaming", "The reply streams into the panel word by word."],
  done: [
    "Done",
    "The reply finished and the panel is ready for the next question.",
  ],
} as const;

/** Ask a question in the side panel and watch it type, then stream the reply. */
export function WiredChatPanel() {
  const [run, setRun] = useState<{ id: number; question: Question } | null>(
    null,
  );
  const words = run?.question.reply.split(" ").length ?? 0;
  const ticks = useTicks(run !== null, 100, run?.id, TYPING_TICKS + words);
  const count = Math.max(0, Math.min(ticks - TYPING_TICKS, words));
  const running = run !== null && count < words;
  const phase = !run
    ? "idle"
    : ticks < TYPING_TICKS
      ? "typing"
      : running
        ? "streaming"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4">
      <ChatPanel>
        <ChatPanelMessages>
          {run ? (
            <>
              <ChatPanelUserMessage>{run.question.prompt}</ChatPanelUserMessage>
              {phase === "typing" && <ChatPanelTyping />}
              {count > 0 && (
                <StreamingText
                  segments={[{ text: run.question.reply }]}
                  count={count}
                  streaming={running}
                  className="text-foreground/70 min-h-0 max-w-[85%] self-start text-xs"
                />
              )}
            </>
          ) : (
            <ChatPanelAssistantMessage>
              Ask about anything in this workspace.
            </ChatPanelAssistantMessage>
          )}
        </ChatPanelMessages>
        <ChatPanelComposer placeholder="Pick a question below" />
      </ChatPanel>
      {!running && (
        <Suggestions
          className={starterRow}
          suggestions={QUESTIONS.map((question) => question.prompt)}
          selectedSuggestion={null}
          cycle={0}
          onSuggestion={(prompt) =>
            setRun({
              id: (run?.id ?? 0) + 1,
              question: QUESTIONS.find(
                (question) => question.prompt === prompt,
              ) ?? { prompt, reply: "Here is a short answer." },
            })
          }
        />
      )}
    </div>
  );
}

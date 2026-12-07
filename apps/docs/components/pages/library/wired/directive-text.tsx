"use client";

import { useState } from "react";
import { CalendarIcon, FileTextIcon, UserIcon, WrenchIcon } from "lucide-react";
import { defaultDirectiveFormatter } from "@assistant-ui/react";
import { createDirectiveText } from "@/components/assistant-ui/elements/directive-text";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const DirectiveText = createDirectiveText(defaultDirectiveFormatter, {
  iconMap: {
    tool: WrenchIcon,
    file: FileTextIcon,
    calendar: CalendarIcon,
    user: UserIcon,
  },
});

/** A directive stays one token, so a chip never streams in half-typed. */
const TOKEN = /(:\w+\[[^\]]*\](?:\{[^}]*\})?|\s+)/;

type Answer = { prompt: string; text: string };

const ANSWERS: readonly Answer[] = [
  {
    prompt: "Who should review the PR?",
    text: "Ask :user[Maya Chen]{name=maya}. She wrote :file[thread-list.ts]{name=thread-list} and knows the restore path.",
  },
  {
    prompt: "Plan my Friday",
    text: "Block 9 to 11 on :calendar[Focus]{name=focus} for :file[q3-report.pdf]{name=q3-report}, then run :tool[Send Digest]{name=send_digest} at 4.",
  },
  {
    prompt: "Which tool checks the weather?",
    text: "Use :tool[Get Weather]{name=get_weather}. It reads :file[forecast.json]{name=forecast}, which refreshes every hour.",
  },
];

const answerFor = (prompt: string): Answer =>
  ANSWERS.find((answer) => answer.prompt === prompt) ?? {
    prompt,
    text: "Nothing matched that by name. Try :tool[Search Docs]{name=search_docs} with the same words.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  writing: ["Writing", "Each mention turns into a chip the moment it arrives."],
  done: [
    "Answered",
    "People, files, tools and events read as chips in the text.",
  ],
  stopped: ["Stopped", "The answer was stopped; the chips so far stay."],
} as const;

/** Ask something and watch the answer's mentions arrive as inline chips. */
export function WiredDirectiveText() {
  const [run, setRun] = useState<{
    id: number;
    answer: Answer;
    stoppedAt: number | null;
  } | null>(null);
  const tokens = run?.answer.text.split(TOKEN).filter(Boolean) ?? [];
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    70,
    run?.id,
    tokens.length,
  );
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < tokens.length;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "writing"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={ANSWERS.map((answer) => answer.prompt)}
      placeholder="Or ask something else"
      hint="Ask something and the answer points at people, files and tools by name."
      prompt={run?.answer.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          answer: answerFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <p className="text-sm leading-relaxed">
          <DirectiveText
            text={tokens.slice(0, run.stoppedAt ?? ticks).join("")}
          />
        </p>
      )}
    </WiredThread>
  );
}
